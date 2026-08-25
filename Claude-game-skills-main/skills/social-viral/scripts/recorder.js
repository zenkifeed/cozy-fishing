// recorder.js — quay CLIP KẾT LIỄU để KHOE (Ch.08: "fatality là khoảnh khắc viral").
// Thu trực tiếp canvas WebGL (#scene) qua captureStream + ghép tiếng game (Sound) → 1 blob video,
// để phần "khoe chiến tích" share NGUYÊN clip kết liễu — lan truyền mạnh hơn ảnh tĩnh.
// Fail-safe tuyệt đối: trình duyệt không hỗ trợ / lỗi → no-op trả null, KHÔNG throw, KHÔNG kẹt game.
// CHỈ dùng ở browser (main.js); engine/sim headless KHÔNG import file này.

// chọn mime tốt nhất: mp4 (iOS/Safari share đẹp) → webm vp9/vp8 (Android/desktop) → webm thường.
const MIMES = [
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];
function pickMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  for (const m of MIMES) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (_) {} }
  return '';
}
const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
// iOS Safari: clip QUÁ NGẮN (KO thường) thường chưa kịp tạo keyframe + flush dữ liệu → blob RỖNG
// (fatality dài hơn nên ra clip bình thường). Giữ thu tối thiểu MIN_MS trước khi stop để luôn đủ ≥1 chunk.
const MIN_MS = 1200;

export const Recorder = {
  rec: null, chunks: [], stream: null, _vstream: null, mime: '', recording: false, _failsafe: 0, _t0: 0,

  available() {
    return typeof MediaRecorder !== 'undefined'
      && typeof HTMLCanvasElement !== 'undefined'
      && !!HTMLCanvasElement.prototype.captureStream
      && !!pickMime();
  },

  // bắt đầu thu canvas (+ audioStream nếu có). Trả true nếu thu được, false nếu không hỗ trợ.
  // maxMs = trần an toàn (chỉ tự stop nếu stop() không bao giờ được gọi). KO thường ~2–5s,
  // nhưng cutscene FATALITY dài hơn → caller truyền trần lớn hơn để clip không bị cắt giữa chừng.
  start(canvas, audioStream, maxMs = 9000) {
    if (this.recording) this.cancel();
    if (!canvas || !this.available()) return false;
    try {
      this._vstream = canvas.captureStream(30);
      const tracks = this._vstream.getVideoTracks().slice();
      // CHÚ Ý: chỉ MƯỢN audio track (thuộc destination cố định của Sound) — KHÔNG stop nó lúc dọn.
      if (audioStream && audioStream.getAudioTracks) tracks.push(...audioStream.getAudioTracks());
      this.stream = new MediaStream(tracks);
      this.mime = pickMime();
      this.rec = new MediaRecorder(this.stream, { mimeType: this.mime, videoBitsPerSecond: 6_000_000 });
      this.chunks = [];
      this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.rec.start(200);   // timeslice → chunk đều, không mất dữ liệu nếu stop sớm
      this._t0 = nowMs();    // mốc bắt đầu → stop() đảm bảo thu đủ MIN_MS (vá iOS clip rỗng khi KO ngắn)
      this.recording = true;
      // chốt chặn: tự stop sau maxMs (KO thường ~2–5s; FATALITY dài hơn nên caller cấp trần lớn hơn)
      this._failsafe = setTimeout(() => { try { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); } catch (_) {} }, maxMs);
      return true;
    } catch (_) { this.recording = false; this.rec = null; this._stopVideo(); return false; }
  },

  // dừng & trả {blob,url,type,ext} | null. Có timeout 1.5s để KHÔNG bao giờ treo game.
  stop() {
    return new Promise((resolve) => {
      const r = this.rec;
      clearTimeout(this._failsafe);
      if (!this.recording || !r) { this._cleanup(); return resolve(null); }
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        this.recording = false;
        let out = null;
        try {
          if (this.chunks.length) {
            const type = (this.mime || 'video/webm').split(';')[0];
            const blob = new Blob(this.chunks, { type });
            if (blob.size > 0) out = { blob, url: URL.createObjectURL(blob), type, ext: type.indexOf('mp4') >= 0 ? 'mp4' : 'webm' };
          }
        } catch (_) { out = null; }
        this._cleanup();
        resolve(out);
      };
      // thực sự dừng: ép xả chunk cuối (requestData) rồi stop; failsafe 1.5s để không bao giờ treo game
      const doStop = () => {
        r.onstop = finish;
        try {
          if (r.state !== 'inactive') { try { r.requestData(); } catch (_) {} r.stop(); }
          else finish();
        } catch (_) { finish(); }
        setTimeout(finish, 2500);   // failsafe: onstop trễ/không bắn (iOS finalize mp4 chậm) → vẫn resolve, đủ thời gian xả chunk cuối
      };
      // iOS: nếu mới thu < MIN_MS (KO thường), chờ cho đủ rồi mới stop → tránh blob rỗng
      const wait = Math.max(0, MIN_MS - (nowMs() - (this._t0 || 0)));
      if (wait > 0) setTimeout(doStop, wait); else doStop();
    });
  },

  cancel() {
    clearTimeout(this._failsafe);
    try { if (this.rec && this.rec.state !== 'inactive') { this.rec.onstop = null; this.rec.stop(); } } catch (_) {}
    this.recording = false;
    this._cleanup();
  },

  // chỉ stop track VIDEO (canvas capture); audio track là của Sound, để nguyên dùng lại trận sau.
  _stopVideo() { try { this._vstream && this._vstream.getVideoTracks().forEach(t => t.stop()); } catch (_) {} this._vstream = null; },
  _cleanup() { this._stopVideo(); this.stream = null; this.rec = null; this.chunks = []; },
};
