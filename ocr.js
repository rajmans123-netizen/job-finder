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
    // a full page: find the columns and blocks, keep the lines. Sauvola thresholding decides dark/light patch by patch,
    // so a photo that's darker in one corner (room light, a shadow) or has coloured headings still reads
    await w.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1', thresholding_method: String(window.__ocrThreshold ?? 2) });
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
    const { data } = await w.recognize(canvases[i], {}, { blocks: true, text: true });
    out.push(layout(data, canvases[i].width) || data.text);
  }
  onProg = null;
  return out.join('\n');
}

// The reader sometimes puts two columns on one line ("Cabin Crew   Apr 2023 - Present   Bachelor of Arts").
// Each word comes with its position, so split a line at wide gaps: the second column's text goes after the rest;
// a date in the middle stays with its job; a date at the end goes with whichever column starts near it.
const dateish = t => /^(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s,'\/-]*)?(?:19|20)\d{2}/i.test(t)
  || t.length < 60 && /(?:19|20)\d{2}|present|current|till/i.test(t) || t.length < 25 && /^[a-z .,]+,\s*(?:india|[a-z]+)$/i.test(t);
const CONTACT = /@|\+?\d[\d\s-]{7,}\d|linkedin|github|www\.|https?:|example\.com/i;
export function layout(data, W) {
  const lines = (data.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || []));
  if (!lines.length) return '';
  const rows = lines.map(l => {
    const segs = []; let cur = null, prevH = 0;
    for (const w of (l.words || []).filter(w => w.text && w.text.trim())) {
      const wh = Math.max(8, w.bbox.y1 - w.bbox.y0), h = Math.min(prevH || wh, wh);   // the smaller of the two words: a big heading next to small text mustn't hide the gap
      const bullet = cur && segs.length === 0 && cur.t.length <= 2 && !/[a-z0-9]/i.test(cur.t);   // "•   Built…" is one piece
      if (cur && !bullet && w.bbox.x0 - cur.x1 > Math.max(h * 1.6, W * 0.02)) { segs.push(cur); cur = null; }
      if (!cur) cur = { x0: w.bbox.x0, x1: w.bbox.x1, t: w.text }; else { cur.t += ' ' + w.text; cur.x1 = w.bbox.x1; }
      prevH = wh;
    }
    if (cur) segs.push(cur);
    return segs;
  });
  const isText = x => !dateish(x.t) && !CONTACT.test(x.t);
  const colNear = i => {   // where the second column starts around row i, if there is one
    const win = rows.slice(Math.max(0, i - 8), i + 9), near = win.flatMap(r => r.slice(1)).filter(isText).map(x => x.x0).sort((a, b) => a - b);
    return win.filter(r => r.slice(1).some(isText)).length >= 2 ? near[near.length >> 1] : null;
  };
  const out = [], tail = [];
  rows.forEach((segs, i) => {
    if (!segs.length) return;
    const col0 = segs[0].x0 > W * 0.35 ? colNear(i) : null;
    if (col0 != null && segs[0].x0 > col0 - W * 0.06) return tail.push(...segs.map(s => s.t));   // a whole line inside the second column
    out.push(segs[0].t);
    segs.slice(1).forEach((s, k) => {
      if (!dateish(s.t)) return tail.push(s.t);
      if (k < segs.length - 2) return out.push(s.t);   // a date with more text after it: it ends the left column's line
      const col = colNear(i);   // a real second column runs down several lines and isn't the email or phone in the header
      (col != null && s.x0 > col - W * 0.06 ? tail : out).push(s.t);
    });
  });
  return [...out, ...tail].join('\n');
}
