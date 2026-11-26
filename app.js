// Job Finder: the page. Reads the CV on the phone (pdf.js for PDFs, mammoth for Word, tesseract for photos and scanned PDFs),
// shows what it found, and builds job-site searches that are already filled in. A filter searches one specific job in any place.
// Only the found titles, skills, city and filters are saved (localStorage), never the CV.
import { readResume, searchLinks, cityInfo, place, CITIES, TITLES } from './parse.js';
import { prepImage, toCanvas, readCanvases } from './ocr.js';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const MAMMOTH = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
const KEY = 'jobfinder.v2';
const $ = id => document.getElementById(id);
const SITE_DOT = { li: '#0A66C2', nk: '#275DF5', in: '#2557A7', gj: '#34A853', fi: '#6E00BE' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let S = null, showAllSkills = false;

// ---------- reading files
const loaded = {};
function loadScript(src) {
  return loaded[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete loaded[src]; no(new Error('Could not load the reader. Check your internet and try again.')); }; document.head.appendChild(s); });
}
async function pdfDoc(buf) {
  await loadScript(PDFJS); window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  try { return await window.pdfjsLib.getDocument({ data: buf }).promise; }
  catch (e) { throw new Error(/password/i.test(e && (e.name + e.message)) ? 'This PDF has a password. Open it, save a copy without the password, or take a photo of the CV.' : "This PDF looks damaged. Try saving it again, or take a photo of the CV."); }
}
async function pdfText(doc) {
  const pages = [];
  for (let p = 1; p <= Math.min(doc.numPages, 6); p++) {
    const page = await doc.getPage(p), W = page.getViewport({ scale: 1 }).width, tc = await page.getTextContent();
    const items = tc.items.filter(it => it.str && it.str.trim()).map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 10 }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];   // pieces on the same baseline
    for (const it of items) { const r = rows.find(r => Math.abs(r.y - it.y) < Math.max(2, it.h * 0.4)); if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] }); }
    const segs = [];   // split a row where a wide gap means two separate things (a second column, or dates pushed to the right)
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x); let cur = null;
      for (const it of r.items) {
        if (cur && it.x - cur.x1 > Math.max(22, it.h * 2.2)) { segs.push(cur); cur = null; }
        if (!cur) { cur = { y: r.y, x0: it.x, x1: it.x + it.w, text: it.s }; continue; }
        const gap = it.x - cur.x1; cur.text += (gap > it.h * 0.12 && !/\s$/.test(cur.text) && !/^\s/.test(it.s) ? ' ' : '') + it.s; cur.x1 = Math.max(cur.x1, it.x + it.w);
      }
      if (cur) segs.push(cur);
    }
    // two columns side by side: read the left column top to bottom, then the right one.
    // A second column starts at one x; dates pushed to the right edge don't count as a column.
    let split = null; const right = segs.filter(s => s.x0 > W * 0.28);
    const dateLike = right.filter(s => s.text.length < 32 && /\b(?:19|20)\d{2}\b|present|till|current/i.test(s.text)).length;
    if (right.length >= Math.max(6, segs.length * 0.25) && dateLike < right.length * 0.4) {
      const xs = right.map(s => s.x0).sort((a, b) => a - b), med = xs[xs.length >> 1];
      const near = right.filter(s => Math.abs(s.x0 - med) < 8).length, crossing = segs.filter(s => s.x0 < med - 30 && s.x1 > med + 12).length;
      if (near >= right.length * 0.6 && crossing <= segs.length * 0.12) split = med - 15;
    }
    const byY = (a, b) => b.y - a.y || a.x0 - b.x0;
    const order = split == null ? segs.sort(byY) : [...segs.filter(s => s.x0 < split).sort(byY), ...segs.filter(s => s.x0 >= split).sort(byY)];
    pages.push(order.map(s => s.text.trim()).join('\n'));
  }
  return pages.join('\n');
}
async function pdfCanvases(doc) {   // a scanned PDF: draw the pages so the photo reader can read them
  const out = [];
  for (let p = 1; p <= Math.min(doc.numPages, 3); p++) {
    const page = await doc.getPage(p), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.min(3, 2000 / v1.width) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: vp }).promise;
    out.push(toCanvas(c, c.width, c.height));
  }
  return out;
}
async function docxText(buf) {   // via HTML, so line breaks inside a paragraph stay line breaks
  await loadScript(MAMMOTH);
  const html = (await window.mammoth.convertToHtml({ arrayBuffer: buf })).value;
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|h[1-6]|li|tr|td|th)>/gi, '$&\n'), 'text/html');   // inert: nothing in the file runs or loads
  return doc.body.textContent;
}
const hasText = t => t && t.replace(/\s/g, '').length >= 80;
const isImage = f => (f.type || '').startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|bmp)$/i.test(f.name || '');

let reading = false, lastText = '';
async function readFiles(files) {
  files = [...files]; if (!files.length || reading) return;
  reading = true; showMsg(''); busy('Reading your CV…');
  try {
    const texts = [], photos = [];
    for (const f of files.slice(0, 6)) {
      const name = (f.name || '').toLowerCase(), type = f.type || '';
      if (isImage(f)) photos.push(f);
      else if (type === 'application/pdf' || name.endsWith('.pdf')) {
        const doc = await pdfDoc(await f.arrayBuffer()), t = await pdfText(doc);
        if (hasText(t)) texts.push(t);
        else { busy('This PDF is a scan. Reading it like a photo…'); texts.push(await readCanvases(await pdfCanvases(doc), progress)); }
      } else if (name.endsWith('.docx') || type.includes('wordprocessingml')) texts.push(await docxText(await f.arrayBuffer()));
      else if (name.endsWith('.doc')) throw new Error('This is an old Word file (.doc). Save it as PDF or .docx, or take a photo of the CV.');
      else if (type.startsWith('text/') || name.endsWith('.txt')) texts.push(await f.text());
      else throw new Error("That file type can't be read. Send a PDF, a Word file (.docx) or a photo of the CV.");
    }
    if (photos.length) { busy('Getting the photo ready…'); const cs = []; for (const f of photos) cs.push(await prepImage(f)); texts.push(await readCanvases(cs, progress)); }
    const text = texts.join('\n');
    if (!hasText(text)) throw new Error("Couldn't read the words. Take the photo straight on, in good light, with the whole page in view.");
    lastText = text; show(readResume(text), true);
  } catch (e) { showMsg(e.message || 'Could not read that file. Try a PDF or a clear photo.'); }
  finally { reading = false; busy(null); $('file').value = ''; $('cam').value = ''; }
}
function busy(t) { $('reading').hidden = !t; if (t) { $('readingText').textContent = t; $('bar').hidden = true; } }
function progress(t, f) { $('reading').hidden = false; $('readingText').textContent = t + (f > 0 ? ` ${Math.round(f * 100)}%` : '…'); $('bar').hidden = false; $('barFill').style.width = Math.round((f || 0) * 100) + '%'; }

// ---------- state and saving
const BLANK = { titles: [], also: [], skills: [], searchSkills: [], years: null, yearsFrom: null, edu: null, city: null, remote: false, age: '7', filter: null, fromCV: false };
function show(r, fromCV) {
  showAllSkills = false;
  S = { ...BLANK, titles: r.titles.slice(0, 3), also: r.also.slice(), skills: r.skills.slice(0, 10), searchSkills: r.searchSkills.slice(), years: r.years, yearsFrom: r.yearsFrom,
    edu: r.education ? { label: r.education.label, year: r.education.year, pursuing: r.education.pursuing } : null, city: r.city, fromCV };
  $('fJob').value = ''; $('fPlace').value = '';
  render(); $('start').hidden = true; $('result').hidden = false; $('again').hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' });
  if (!fromCV) setTimeout(() => $('fJob').focus(), 350);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!s || !Array.isArray(s.titles)) return;
    S = { ...BLANK, ...s }; for (const k of ['titles', 'also', 'skills', 'searchSkills']) if (!Array.isArray(S[k])) S[k] = [];
    if (S.filter) { $('fJob').value = S.filter.job || ''; $('fPlace').value = S.filter.placeText || ''; }
    render(); $('start').hidden = true; $('result').hidden = false; $('again').hidden = false;
  } catch (e) {}
}

// ---------- drawing
const yearsLabel = y => y === 0 ? 'Fresher' : y >= 16 ? '15+ years' : y === 1 ? '1 year' : `${y} years`;
const yearsShort = y => y == null ? '' : y === 0 ? 'Fresher' : y >= 16 ? '15+ yrs' : `${y} yr${y === 1 ? '' : 's'}`;
const yInt = () => S.years == null ? null : Math.min(16, Math.floor(S.years));
function render() {
  $('cvLbl').textContent = S.fromCV ? 'From your CV' : 'Your search';
  const y = yInt();
  const sel = `<select id="years" class="${S.years == null ? 'ask' : ''}" aria-label="Experience">${S.years == null ? '<option value="" selected>Experience?</option>' : ''}${Array.from({ length: 17 }, (_, i) => `<option value="${i}"${i === y ? ' selected' : ''}>${yearsLabel(i)}</option>`).join('')}</select>`;
  let h = '';
  if (S.fromCV) {
    h += S.titles.length ? `<div class="chips">${S.titles.map((t, i) => `<button type="button" class="chip on role" data-i="${i}" aria-label="Remove ${esc(t)}">${esc(t)} <span class="x">×</span></button>`).join('')}</div>`
      : `<div class="warn" style="font-size:14px">Couldn't tell which job. Type it below.</div>`;
    const thisYear = new Date().getFullYear(), ey = S.edu && S.edu.year;
    const edu = S.edu ? `${esc(S.edu.label)}${S.edu.pursuing ? (ey > thisYear ? ` (finishing ${ey})` : ' (studying)') : ey ? " '" + String(ey).slice(2) : ''}` : '';
    h += `<div class="meta">${sel}<span>${S.city ? '📍 ' + esc(S.city) : '📍 All India'}</span>${edu ? `<b>🎓 ${edu}</b>` : ''}</div>`;
    if (S.years == null) h += `<div class="meta warn" style="margin-top:6px;font-size:12.5px">Couldn't find your work dates. Pick your experience.</div>`;
    if (S.skills.length) {   // the searched skills first; the rest behind "+ more"
      const order = [...S.searchSkills.filter(s => S.skills.includes(s)), ...S.skills.filter(s => !S.searchSkills.includes(s))], shown = showAllSkills ? order : order.slice(0, 6);
      h += `<div class="skills"><div class="chips">${shown.map(s => `<button type="button" class="chip${S.searchSkills.includes(s) ? ' on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}${order.length > shown.length ? `<button type="button" class="chip more" id="moreSkills">+${order.length - shown.length} more</button>` : ''}</div><small>Green ones get their own search. Tap to change.</small></div>`;
    }
  } else h += `<div class="meta" style="margin:0">${sel}<span>Pick your experience, then type the job below.</span></div>`;
  $('cv').innerHTML = h;
  const ideas = (S.also.length ? S.also : []).filter(t => !(S.filter && S.filter.job === t)).slice(0, 8);
  $('ideas').innerHTML = ideas.map(t => `<button type="button" class="chip" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  $('ideas').hidden = !ideas.length;
  for (const b of $('age').querySelectorAll('[data-v]')) b.classList.toggle('on', b.dataset.v === S.age);
  renderJobs(); save();
}
function currentPlace() {
  if (S.remote) return { remote: true, name: 'Remote' };
  if (S.filter && S.filter.placeText) return place(S.filter.placeText);
  return S.city ? cityInfo(S.city) || place(S.city) : null;
}
function card(head, sub, links) {
  return `<div class="job"><h3>${head}</h3><p>${esc(sub)}</p><div class="sites">`
    + links.map(l => `<a class="site" href="${esc(l.url)}" target="_blank" rel="noopener"><i style="background:${SITE_DOT[l.key]}"></i>${l.site}</a>`).join('') + '</div></div>';
}
function renderJobs() {
  const pl = currentPlace(), where = pl ? pl.name : 'All India', ageTxt = { '1': 'last 24 hours', '3': 'last 3 days', '7': 'last week', any: 'any time' }[S.age];
  const sub = [where, yearsShort(yInt()), 'posted ' + ageTxt].filter(Boolean).join(' · ');
  const opt = { city: pl, years: S.years, age: S.age }, f = S.filter, out = [];
  if (f && f.job) out.push(card(esc(f.job), sub, searchLinks({ title: f.job, ...opt })));
  else {
    for (const t of S.titles) out.push(card(esc(t), sub, searchLinks({ title: t, ...opt })));
    if (S.searchSkills.length) out.push(card('Jobs that ask for ' + esc(S.searchSkills.join(', ')), sub, searchLinks({ skills: S.searchSkills, ...opt })));
  }
  $('jobs').innerHTML = out.join('') || `<div class="empty">${S.fromCV ? 'Type a job above, or tap an idea, to get your searches.' : 'Type the job you want above.'}</div>`;
  $('active').hidden = !f;
  if (f) $('active').innerHTML = `<span>${esc(f.job || 'Your CV jobs')} · ${esc(where)}</span><button type="button" id="clearF">${S.fromCV ? 'Back to my CV jobs' : 'Clear'}</button>`;
}

// ---------- events
$('file').addEventListener('change', e => readFiles(e.target.files || []));
$('cam').addEventListener('change', e => readFiles(e.target.files || []));
$('typeRole').onclick = () => show({ titles: [], also: [], skills: [], searchSkills: [], years: null, yearsFrom: null, city: null, education: null }, false);
$('cv').addEventListener('click', e => {
  if (e.target.closest('#moreSkills')) { showAllSkills = true; return render(); }
  const t = e.target.closest('[data-i]'); if (t) { const [x] = S.titles.splice(+t.dataset.i, 1); if (x && !S.also.includes(x)) S.also.unshift(x); return render(); }
  const k = e.target.closest('[data-s]'); if (!k) return; const s = k.dataset.s;
  if (S.searchSkills.includes(s)) S.searchSkills = S.searchSkills.filter(x => x !== s); else if (S.searchSkills.length >= 3) return toast('Up to 3 skills, or the search gets too wide'); else S.searchSkills.push(s);
  render();
});
$('cv').addEventListener('change', e => { if (e.target.id === 'years') { S.years = e.target.value === '' ? null : +e.target.value; S.yearsFrom = 'picked'; render(); } });
const ACRO = new Set(['hr', 'it', 'ui', 'ux', 'qa', 'qc', 'seo', 'sem', 'ai', 'ml', 'bi', 'aws', 'gst', 'ca', 'cs', 'mis', 'bpo', 'ios', 'sap', 'sql', 'php', 'crm', 'erp', 'fico', 'abap', 'sde', 'bde', 'bdm', 'kyc', 'b2b', 'b2c', 'gcp', 'etl', 'nlp', 'plc', 'cnc', 'cad', 'hvac', 'mep', 'ar', 'ap', 'mr', 'cad/cam']);
function tidyJob(job) {
  job = job.trim().replace(/\s+/g, ' ').slice(0, 60); if (!job) return '';
  const known = TITLES.find(x => x.title.toLowerCase() === job.toLowerCase()); if (known) return known.title;
  if (/[A-Z]/.test(job)) return job;   // they typed their own capitals: keep them
  return job.split(' ').map(w => ACRO.has(w) ? w.toUpperCase() : w.replace(/^\w/, c => c.toUpperCase())).join(' ');
}
function runFilter(job, placeText) {
  job = tidyJob(job); placeText = placeText.trim().slice(0, 40);
  if (!job && !placeText) return toast('Type a job, a city, or both');
  if (placeText && place(placeText)?.remote) { S.remote = true; placeText = ''; }
  else if (placeText) S.remote = false;
  S.filter = { job, placeText }; $('fJob').value = job; render();
  $('active').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('filter').onsubmit = e => { e.preventDefault(); $('fJob').blur(); $('fPlace').blur(); runFilter($('fJob').value, $('fPlace').value); };
$('ideas').onclick = e => { const b = e.target.closest('[data-t]'); if (b) runFilter(b.dataset.t, $('fPlace').value); };
$('active').onclick = e => { if (e.target.id === 'clearF') { S.filter = null; S.remote = false; $('fJob').value = ''; $('fPlace').value = ''; render(); } };
$('age').onclick = e => {
  const b = e.target.closest('[data-v]'); if (b) { S.age = b.dataset.v; render(); }
};
$('share').onclick = async () => {
  const url = location.origin + location.pathname, text = 'Free job finder: send it your CV as a PDF or a photo, and it opens job searches on LinkedIn, Naukri and Indeed that are already done. Your CV never leaves your phone.';
  try { if (navigator.share) return await navigator.share({ title: 'Job Finder', text, url }); } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast('Link copied. Paste it in WhatsApp.'); }
  catch (e) { window.prompt('Copy this link and send it:', url); }
};
$('again').onclick = () => { try { localStorage.removeItem(KEY); } catch (e) {} S = null; showMsg(''); $('result').hidden = true; $('start').hidden = false; $('again').hidden = true; $('fJob').value = ''; $('fPlace').value = ''; window.scrollTo({ top: 0 }); };

$('jobList').innerHTML = TITLES.map(t => `<option value="${esc(t.title)}">`).join('');
$('placeList').innerHTML = ['Remote', ...CITIES.map(c => c.name)].map(n => `<option value="${esc(n)}">`).join('');
function showMsg(m) { $('startMsg').textContent = m; $('startMsg').hidden = !m; }
let tt; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 2200); }

window.JobFinder = { readFiles, text: () => lastText };   // for testing with sample files (the text stays in this page)
try { localStorage.removeItem('jobfinder.v1'); } catch (e) {}
restore();
