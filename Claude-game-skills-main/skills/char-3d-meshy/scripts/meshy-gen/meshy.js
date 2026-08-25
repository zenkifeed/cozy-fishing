'use strict';
/* ============================================================
   Minimal REST client for the Meshy 3D API (https://api.meshy.ai).
   Zero dependencies — Node 18+ global fetch.

   Image-to-3D: POST /openapi/v1/image-to-3d  -> { result: taskId }
   Poll:        GET  /openapi/v1/image-to-3d/{id} -> { status, progress, model_urls, ... }
   Text-to-3D:  POST /openapi/v2/text-to-3d (preview→refine)  [helper included]
   Auth:        Authorization: Bearer <MESHY_API_KEY>
   ============================================================ */

const fs = require('node:fs');
const API = 'https://api.meshy.ai/openapi';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function authHeaders(apiKey) {
  return { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
}

async function _post(url, apiKey, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: authHeaders(apiKey), body: JSON.stringify(body) });
  } catch (e) { const err = new Error(`Network error: ${e.message}`); err.status = 0; throw err; }
  const text = await res.text();
  if (!res.ok) { const err = new Error(`Meshy HTTP ${res.status}: ${text.slice(0, 400)}`); err.status = res.status; throw err; }
  try { return JSON.parse(text); } catch { return { result: text.trim() }; }
}

async function _get(url, apiKey) {
  let res;
  try { res = await fetch(url, { headers: authHeaders(apiKey) }); }
  catch (e) { const err = new Error(`Network error: ${e.message}`); err.status = 0; throw err; }
  const text = await res.text();
  if (!res.ok) { const err = new Error(`Meshy HTTP ${res.status}: ${text.slice(0, 400)}`); err.status = res.status; throw err; }
  return JSON.parse(text);
}

/** Convert a local image file to a base64 data URI (Meshy accepts this as image_url). */
function imageToDataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = (filePath.split('.').pop() || 'png').toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

/** Create an image-to-3D task. Returns the task id. */
async function createImageTo3D({ apiKey, imageUri, opts = {} }) {
  const body = {
    image_url: imageUri,
    ai_model: opts.aiModel || 'meshy-6',
    topology: opts.topology || 'triangle',
    target_polycount: opts.polycount || 30000,
    should_remesh: opts.remesh !== false,
    should_texture: opts.texture !== false,
    enable_pbr: opts.pbr !== false,            // metallic/roughness/normal maps for the 3D viewer
    target_formats: opts.formats || ['glb'],
    origin_at: opts.originAt || 'bottom',
  };
  if (opts.modelType) body.model_type = opts.modelType;          // "lowpoly" for game-ready
  if (opts.texturePrompt) body.texture_prompt = opts.texturePrompt; // +10 credits, sharper material
  if (opts.poseMode) body.pose_mode = opts.poseMode;             // "a-pose"/"t-pose" for later rigging
  if (opts.hdTexture) body.hd_texture = true;
  const json = await _post(`${API}/v1/image-to-3d`, apiKey, body);
  return json.result || json.id;
}

/** Create a text-to-3D PREVIEW task (geometry only). Returns task id. */
async function createTextTo3DPreview({ apiKey, prompt, opts = {} }) {
  const body = {
    mode: 'preview', prompt,
    ai_model: opts.aiModel || 'meshy-6',
    topology: opts.topology || 'triangle',
    target_polycount: opts.polycount || 30000,
    target_formats: opts.formats || ['glb'],
  };
  if (opts.modelType) body.model_type = opts.modelType;
  if (opts.poseMode) body.pose_mode = opts.poseMode;
  const json = await _post(`${API}/v2/text-to-3d`, apiKey, body);
  return json.result || json.id;
}

/** Create a text-to-3D REFINE task (textures the preview). Returns task id. */
async function createTextTo3DRefine({ apiKey, previewTaskId, opts = {} }) {
  const body = { mode: 'refine', preview_task_id: previewTaskId, enable_pbr: opts.pbr !== false, target_formats: opts.formats || ['glb'] };
  if (opts.texturePrompt) body.texture_prompt = opts.texturePrompt;
  const json = await _post(`${API}/v2/text-to-3d`, apiKey, body);
  return json.result || json.id;
}

/** Auto-rig a generated model (humanoid only). input_task_id = the image/text-to-3d task. 5 credits. */
async function createRigging({ apiKey, inputTaskId, modelUrl, heightMeters = 1.7, textureImageUrl }) {
  const body = inputTaskId ? { input_task_id: inputTaskId } : { model_url: modelUrl };
  body.height_meters = heightMeters;
  if (textureImageUrl) body.texture_image_url = textureImageUrl;
  const json = await _post(`${API}/v1/rigging`, apiKey, body);
  return json.result || json.id;
}

/** Apply a preset animation (action_id from the Animation Library) to a rigged model. ~3 credits. */
async function createAnimation({ apiKey, rigTaskId, actionId }) {
  const json = await _post(`${API}/v1/animations`, apiKey, { rig_task_id: rigTaskId, action_id: actionId });
  return json.result || json.id;
}

/** Pull the rigged/animated GLB url out of a task object (fields are nested under .result). */
function riggedGlbUrl(task) { const r = task.result || task; return r.rigged_character_glb_url || (r.model_urls && r.model_urls.glb) || null; }
function animationGlbUrl(task) { const r = task.result || task; return r.animation_glb_url || (r.model_urls && r.model_urls.glb) || null; }

const TASK_PATHS = { text: 'v2/text-to-3d', image: 'v1/image-to-3d', rigging: 'v1/rigging', animation: 'v1/animations' };
const taskUrl = (kind, id) => `${API}/${TASK_PATHS[kind] || TASK_PATHS.image}/${id}`;

async function getTask({ apiKey, id, kind = 'image' }) {
  return _get(taskUrl(kind, id), apiKey);
}

/** Poll a task until SUCCEEDED/FAILED/CANCELED (or timeout). Calls onProgress(progress, status). */
async function pollUntilDone({ apiKey, id, kind = 'image', onProgress, intervalMs = 5000, timeoutMs = 600000 }) {
  const t0 = Date.now();
  for (;;) {
    let task;
    try { task = await getTask({ apiKey, id, kind }); }
    catch (e) { if (e.status === 0 || (e.status >= 500)) { await sleep(intervalMs); continue; } throw e; }
    const status = task.status;
    if (onProgress) onProgress(task.progress || 0, status);
    if (status === 'SUCCEEDED') return task;
    if (status === 'FAILED' || status === 'CANCELED') {
      const err = new Error(`Task ${status}${task.task_error && task.task_error.message ? ': ' + task.task_error.message : ''}`);
      err.task = task; throw err;
    }
    if (Date.now() - t0 > timeoutMs) { const err = new Error(`Poll timeout after ${Math.round(timeoutMs / 1000)}s (last status ${status})`); err.task = task; throw err; }
    await sleep(intervalMs);
  }
}

/** Download a URL to a local file path. */
async function downloadTo(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download HTTP ${res.status} for ${url.slice(0, 80)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

module.exports = {
  imageToDataUri, createImageTo3D, createTextTo3DPreview, createTextTo3DRefine,
  createRigging, createAnimation, riggedGlbUrl, animationGlbUrl,
  getTask, pollUntilDone, downloadTo,
};
