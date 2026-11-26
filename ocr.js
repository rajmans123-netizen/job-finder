// Reads a photo of a CV (or a scanned PDF page drawn on a canvas) in this page with tesseract.js (WebAssembly).
// Only the reader and its English model are downloaded, once; the photo itself is never sent anywhere.
const TJS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let workerP = null, onProg = null;

function loadScript(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load the photo reader. Check your internet and try again.')); document.head.append(s); });
}
function worker() {
  if (!workerP) workerP = (async () => {
    if (!window.Tesseract) await loadScript(TJS);
    const w = await window.Tesseract.createWorker('eng', 1, { logger: m => onProg && onProg(m) });
    await w.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1' });   // a full page: find the columns and blocks, keep the lines
    return w;
  })().catch(e => { workerP = null; throw e; });
  return workerP;
}

// grey, contrast stretched, about 2000 px wide: CV print is small, so it needs more pixels than a label
export async function prepImage(file, maxW = 2000) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(async () => {
    const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); return img;
  }).catch(() => { throw new Error("Couldn't open this photo. Send it as a JPG or PNG, or take a screenshot of it and pick that."); });
  return toCanvas(bmp, bmp.width, bmp.height, maxW);
}
export function toCanvas(src, w0, h0, maxW = 2000) {
  const k = Math.min(2.5, maxW / w0, (maxW * 1.6) / h0);
  const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const y = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = y; hist[y]++; }
  let lo = 255, hi = 0, acc = 0; const n = p.length / 4;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.01 && lo === 255) lo = v; if (acc > n * 0.98) { hi = v; break; } }
  const span = Math.max(40, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(255, (p[i] - lo) * 255 / span)); p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0); return c;
}

// canvases: one per page. progress(text, 0..1)
export async function readCanvases(canvases, progress) {
  const out = [];
  // the first time, the reader downloads its English model (a few MB): show that, so it doesn't look stuck
  onProg = m => { if (/loading|initializ/.test(m.status)) progress?.('Getting the photo reader ready (first time only)', m.progress || 0); };
  progress?.('Getting the photo reader ready', 0);
  const w = await worker();
  for (let i = 0; i < canvases.length; i++) {
    const label = canvases.length > 1 ? `Reading page ${i + 1} of ${canvases.length}` : 'Reading your CV';
    onProg = m => { if (m.status === 'recognizing text') progress?.(label, m.progress); };
    progress?.(label, 0);
    const { data } = await w.recognize(canvases[i]);
    out.push(data.text);
  }
  onProg = null;
  return out.join('\n');
}
