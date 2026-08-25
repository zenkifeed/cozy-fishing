'use strict';
/* ============================================================
   Minimal REST client for the Google Gemini image API.
   Zero dependencies — uses Node 18+ global fetch.

   Supports two model families on generativelanguage.googleapis.com:
     • Gemini native image  (e.g. gemini-2.5-flash-image)  -> :generateContent
     • Imagen               (e.g. imagen-4.0-generate-001)  -> :predict
   They have different request/response shapes, handled below.
   ============================================================ */

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function mimeToExt(mime) {
  if (!mime) return 'png';
  if (/jpe?g/i.test(mime)) return 'jpg';
  if (/webp/i.test(mime)) return 'webp';
  return 'png';
}

const isImagenModel = (model) => /^imagen/i.test(model);

/**
 * Generate one image. Resolves to { buffer, mime, ext }.
 * Throws on HTTP error or when no image is returned (e.g. a safety refusal);
 * the thrown error carries `.status` for the retry layer.
 */
async function generateImage({ apiKey, model, prompt, aspect = '1:1', imageSize, signal, referenceImages }) {
  if (!apiKey) throw new Error('Missing API key (set GEMINI_API_KEY).');
  const imagen = isImagenModel(model);
  const url = `${API_ROOT}/${model}:${imagen ? 'predict' : 'generateContent'}`;

  // imageSize (e.g. "1K"/"2K"/"4K") only on supported Gemini image models; sent
  // only when explicitly requested so other models aren't handed an unknown field.
  const imageConfig = { aspectRatio: aspect };
  if (imageSize) imageConfig.imageSize = imageSize;

  // Optional reference image(s) for image-conditioned generation (keep a character
  // consistent across poses/frames). Gemini-native only — each is { mime, data(base64) }.
  const refParts = (!imagen && Array.isArray(referenceImages))
    ? referenceImages.filter(Boolean).map((r) => ({ inlineData: { mimeType: r.mime || 'image/png', data: r.data } }))
    : [];

  const body = imagen
    ? { instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: aspect } }
    : {
        // reference image parts FIRST, then the text instruction (the model treats
        // leading images as context to condition on).
        contents: [{ parts: [...refParts, { text: prompt }] }],
        // TEXT+IMAGE is accepted across all current Gemini image models (some
        // preview models reject IMAGE-only); the image part is picked out below.
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig },
      };

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    // Network-level failure (DNS, reset, timeout) — mark retriable.
    const err = new Error(`Network error calling Gemini: ${e.message}`);
    err.status = 0;
    throw err;
  }

  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`Gemini API HTTP ${res.status}: ${text.slice(0, 500)}`);
    err.status = res.status;
    throw err;
  }

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Could not parse API response as JSON: ${text.slice(0, 300)}`);
  }

  if (imagen) {
    const pred = json.predictions && json.predictions[0];
    const b64 = pred && (pred.bytesBase64Encoded || (pred.image && pred.image.bytesBase64Encoded));
    if (!b64) throw new Error(`No image in Imagen response: ${text.slice(0, 400)}`);
    const mime = (pred && pred.mimeType) || 'image/png';
    return { buffer: Buffer.from(b64, 'base64'), mime, ext: mimeToExt(mime) };
  }

  const cand = json.candidates && json.candidates[0];
  const parts = (cand && cand.content && cand.content.parts) || [];
  const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
  if (!imgPart) {
    const note = parts.map((p) => p.text).filter(Boolean).join(' ');
    const fr = cand && cand.finishReason;
    const pf = json.promptFeedback && json.promptFeedback.blockReason;
    throw new Error(
      `No image returned` +
        (fr ? ` (finishReason=${fr})` : '') +
        (pf ? ` (blocked=${pf})` : '') +
        (note ? `: ${note.slice(0, 250)}` : '')
    );
  }
  const mime = imgPart.inlineData.mimeType || 'image/png';
  return { buffer: Buffer.from(imgPart.inlineData.data, 'base64'), mime, ext: mimeToExt(mime) };
}

function isRetriable(err) {
  const s = err && err.status;
  if (s === 429) return true; // rate limited
  if (s === 0) return true; // network error
  if (typeof s === 'number' && s >= 500 && s <= 599) return true; // server error
  return false;
}

/** generateImage + exponential backoff (2s, 4s, 8s, 16s with jitter). */
async function generateWithRetry(opts, { retries = 4, onRetry } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await generateImage(opts);
    } catch (e) {
      lastErr = e;
      if (attempt === retries || !isRetriable(e)) break;
      const base = 2000 * Math.pow(2, attempt); // 2s, 4s, 8s, 16s
      const wait = Math.round(base * (0.85 + Math.random() * 0.3));
      if (onRetry) onRetry(e, attempt + 1, wait);
      await sleep(wait);
    }
  }
  throw lastErr;
}

module.exports = { generateImage, generateWithRetry, mimeToExt, isImagenModel, isRetriable };
