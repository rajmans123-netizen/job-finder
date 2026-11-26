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
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let S = null;

// ---------- reading files
const loaded = {};
function loadScript(src) {
  return loaded[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load the reader. Check your internet and try again.')); document.head.appendChild(s); });
}
async function pdfDoc(buf) { await loadScript(PDFJS); window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; return window.pdfjsLib.getDocument({ data: buf }).promise; }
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
    // two columns side by side: read the left column top to bottom, then the right one
    let split = null; const right = segs.filter(s => s.x0 > W * 0.28);
    if (right.length >= Math.max(6, segs.length * 0.25)) {
      const xs = right.map(s => s.x0).sort((a, b) => a - b), med = xs[xs.length >> 1];
      const near = right.filter(s => Math.abs(s.x0 - med) < 30).length, crossing = segs.filter(s => s.x0 < med - 30 && s.x1 > med + 12).length;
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
async function docxText(buf) { await loadScript(MAMMOTH); return (await window.mammoth.extractRawText({ arrayBuffer: buf })).value; }
const hasText = t => t && t.replace(/\s/g, '').length >= 80;
const isImage = f => (f.type || '').startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|bmp)$/i.test(f.name || '');

async function readFiles(files) {
  files = [...files]; if (!files.length) return;
  showMsg(''); busy('Reading your CV…');
  try {
    const texts = [], photos = [];
    for (const f of files) {
      const name = (f.name || '').toLowerCase(), type = f.type || '';
      if (isImage(f)) photos.push(f);
      else if (type === 'application/pdf' || name.endsWith('.pdf')) {
        const doc = await pdfDoc(await f.arrayBuffer()), t = await pdfText(doc);
        if (hasText(t)) texts.push(t);
        else { busy('This PDF is a scan. Reading it like a photo…'); texts.push(await readCanvases(await pdfCanvases(doc), progress)); }
      } else if (name.endsWith('.docx') || type.includes('wordprocessingml')) texts.push(await docxText(await f.arrayBuffer()));
      else if (name.endsWith('.doc')) throw new Error('This is an old Word file (.doc). Save it as PDF or .docx, or take a photo of the CV.');
      else texts.push(await f.text());
    }
    if (photos.length) { busy('Getting the photo ready…'); const cs = []; for (const f of photos) cs.push(await prepImage(f)); texts.push(await readCanvases(cs, progress)); }
    const text = texts.join('\n');
    if (!hasText(text)) throw new Error("Couldn't read words in that. If it's a photo, take it straight on in good light with the whole page in view, or paste the text.");
    show(readResume(text), text, photos.length > 0);
  } catch (e) { showMsg(e.message || 'Could not read that file. Try a PDF or a clear photo, or paste the text.'); }
  finally { busy(null); $('file').value = ''; $('cam').value = ''; }
}
function busy(t) { $('reading').hidden = !t; if (t) { $('readingText').textContent = t; $('bar').hidden = true; } }
function progress(t, f) { $('reading').hidden = false; $('readingText').textContent = t + (f > 0 ? ` ${Math.round(f * 100)}%` : '…'); $('bar').hidden = false; $('barFill').style.width = Math.round((f || 0) * 100) + '%'; }

// ---------- state and saving
function show(r, raw, fromPhoto) {
  S = { titles: r.titles.slice(0, 3), also: r.also.slice(), skills: r.skills.slice(0, 10), searchSkills: r.searchSkills.slice(), years: r.years, yearsFrom: r.yearsFrom,
    edu: r.education ? { label: r.education.label, year: r.education.year, pursuing: r.education.pursuing } : null, city: r.city, remote: false, age: '7', filter: null, raw: raw || '', fromPhoto: !!fromPhoto, blank: !raw };
  render(); $('start').hidden = true; $('result').hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' });
}
function save() { try { const { raw, ...keep } = S; localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) {} }
function restore() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.titles)) { S = { ...s, raw: '' }; render(); $('start').hidden = true; $('result').hidden = false; } } catch (e) {}
}

// ---------- drawing
const yearsLabel = y => y === 0 ? 'Fresher' : y >= 16 ? '15+ years' : y === 1 ? '1 year' : `${y} years`;
const yearsShort = y => y == null ? '' : y === 0 ? 'Fresher' : y >= 16 ? '15+ yrs' : `${y} yr${y === 1 ? '' : 's'}`;
function render() {
  $('readHead').textContent = S.blank ? 'Your search' : 'From your CV';
  // summary
  const yRound = S.years == null ? null : Math.min(16, Math.floor(S.years));
  const yNote = S.years == null ? "Couldn't find your work dates. Pick yours." : { dates: 'From the dates in your CV' + (S.years % 1 ? ` (${S.years} years)` : ''), said: 'From what your CV says', guess: "From the dates it found. Check it's right.", fresher: 'Your CV says fresher' }[S.yearsFrom] || '';
  const rows = [];
  if (!S.blank) rows.push(['Looks like', S.titles.length ? `<div class="chips">${S.titles.map((t, i) => `<button type="button" class="chip on" data-i="${i}">${esc(t)} <span class="x" aria-label="remove">×</span></button>`).join('')}</div>` : '<span class="miss">Couldn\'t tell. Type the job you want below.</span>']);
  rows.push(['Experience', `<select id="years">${S.years == null ? '<option value="" selected>Pick one</option>' : ''}${Array.from({ length: 17 }, (_, y) => `<option value="${y}"${y === yRound ? ' selected' : ''}>${yearsLabel(y)}</option>`).join('')}</select>${yNote ? `<small${S.years == null || S.yearsFrom === 'guess' ? ' style="color:var(--amb)"' : ''}>${esc(yNote)}</small>` : ''}`]);
  if (!S.blank) {
    rows.push(['Education', S.edu ? `${esc(S.edu.label)}${S.edu.year ? `<small>${S.edu.pursuing ? 'Finishing ' : ''}${S.edu.year}</small>` : S.edu.pursuing ? '<small>Still studying</small>' : ''}` : '<span class="miss">Not found</span>']);
    rows.push(['City', S.city ? esc(S.city) : '<span class="miss">Not found, so all of India</span>']);
    if (S.skills.length) rows.push(['Skills', `<div class="chips">${S.skills.map(s => `<button type="button" class="chip sk${S.searchSkills.includes(s) ? ' on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div><small>The green ones get their own search. Tap to change (up to 3).</small>`]);
  }
  $('sum').innerHTML = rows.map(([k, v]) => `<div class="r"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
  $('sum').hidden = false;
  // filter ideas
  const ideas = (S.also.length ? S.also : S.titles).slice(0, 8);   // titles not already searched below
  $('ideas').innerHTML = ideas.map(t => `<button type="button" class="chip add" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  $('ideasBox').hidden = !ideas.length;
  // options
  for (const b of $('age').children) b.classList.toggle('on', b.dataset.v === S.age);
  $('remote').checked = S.remote;
  renderJobs(); save();
}
function currentPlace() {
  if (S.remote) return { remote: true, name: 'Remote' };
  if (S.filter && S.filter.placeText) return place(S.filter.placeText);
  return S.city ? cityInfo(S.city) || place(S.city) : null;
}
function card(head, sub, links, dark) {
  return `<div class="job"><div class="top${dark ? ' skill' : ''}"><b>${head}</b><small>${esc(sub)}</small></div><div class="sites">`
    + links.map((l, i) => `<a class="site${i === links.length - 1 && links.length % 2 ? ' wide' : ''}" href="${esc(l.url)}" target="_blank" rel="noopener"><i style="background:${SITE_DOT[l.key]}"></i><span>${l.site}</span>${ARROW}</a>`).join('') + '</div></div>';
}
function renderJobs() {
  const pl = currentPlace(), where = pl ? pl.name : 'All India', ageTxt = { '1': 'last 24 hours', '3': 'last 3 days', '7': 'last week', any: 'any time' }[S.age];
  const sub = [where, yearsShort(S.years == null ? null : Math.min(16, Math.floor(S.years))), 'posted ' + ageTxt].filter(Boolean).join(' · ');
  const opt = { city: pl, years: S.years, age: S.age };
  const f = S.filter, out = [];
  if (f && f.job) out.push(card(esc(f.job), sub, searchLinks({ title: f.job, ...opt })));
  else {
    for (const t of S.titles) out.push(card(esc(t), sub, searchLinks({ title: t, ...opt })));
    if (S.searchSkills.length) out.push(card('Jobs asking for your skills', S.searchSkills.join(' · ') + ' · ' + sub, searchLinks({ skills: S.searchSkills, ...opt }), true));
  }
  $('jobs').innerHTML = out.join('') || '<div class="card note">Type the job you want above to get your searches.</div>';
  $('jobsHead').textContent = f ? 'Your search' : S.blank ? 'Your searches' : 'Jobs already searched for you';
  $('active').hidden = !f;
  if (f) $('active').innerHTML = `<span>Showing ${esc(f.job || 'your CV jobs')} in ${esc(where)}</span><button type="button" id="clearF">${S.blank ? 'Clear' : 'Show all my matches'}</button>`;
  $('rawBox').hidden = !S.raw; $('raw').textContent = (S.raw || '').slice(0, 4000);
}

// ---------- events
$('file').addEventListener('change', e => readFiles(e.target.files || []));
$('cam').addEventListener('change', e => readFiles(e.target.files || []));
$('showPaste').onclick = () => { $('pasteBox').hidden = false; $('pasteText').focus(); };
$('readPaste').onclick = () => { const t = $('pasteText').value; if (t.replace(/\s/g, '').length < 40) return showMsg('Paste a bit more of your CV, or just search a job.'); show(readResume(t), t); };
$('typeRole').onclick = () => { show({ titles: [], also: [], skills: [], searchSkills: [], years: null, yearsFrom: null, city: null, education: null }, ''); setTimeout(() => $('fJob').focus(), 300); };
$('sum').addEventListener('click', e => {
  const t = e.target.closest('[data-i]'); if (t) { const [x] = S.titles.splice(+t.dataset.i, 1); if (!S.also.includes(x)) S.also.unshift(x); return render(); }
  const k = e.target.closest('[data-s]'); if (!k) return; const s = k.dataset.s;
  if (S.searchSkills.includes(s)) S.searchSkills = S.searchSkills.filter(x => x !== s); else if (S.searchSkills.length >= 3) return toast('Up to 3 skills, or the search gets too wide'); else S.searchSkills.push(s);
  render();
});
$('sum').addEventListener('change', e => { if (e.target.id === 'years') { S.years = e.target.value === '' ? null : +e.target.value; S.yearsFrom = 'picked'; render(); } });
function runFilter(job, placeText) {
  job = job.trim().replace(/\s+/g, ' '); placeText = placeText.trim();
  if (!job && !placeText) return toast('Type a job, a place, or both');
  const known = TITLES.find(x => x.title.toLowerCase() === job.toLowerCase()); if (known) job = known.title; else if (job) job = job.replace(/\b\w/g, c => c.toUpperCase());
  if (placeText && place(placeText)?.remote) { S.remote = true; placeText = ''; }
  S.filter = { job, placeText }; render(); $('jobsHead').scrollIntoView({ behavior: 'smooth' });
}
$('filter').onsubmit = e => { e.preventDefault(); $('fJob').blur(); $('fPlace').blur(); runFilter($('fJob').value, $('fPlace').value); };
$('ideas').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; $('fJob').value = b.dataset.t; runFilter(b.dataset.t, $('fPlace').value); };
$('active').onclick = e => { if (e.target.id === 'clearF') { S.filter = null; $('fJob').value = ''; $('fPlace').value = ''; render(); } };
$('remote').onchange = e => { S.remote = e.target.checked; render(); };
$('age').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { S.age = b.dataset.v; render(); } };
$('share').onclick = async () => {
  const url = location.origin + location.pathname, text = 'Free job finder: send it your CV as a PDF or a photo and it gives you job searches on LinkedIn, Naukri and Indeed that are already done. Your CV never leaves your phone.';
  try { if (navigator.share) await navigator.share({ title: 'Job Finder', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Link copied'); } } catch (e) {}
};
$('again').onclick = () => { try { localStorage.removeItem(KEY); } catch (e) {} S = null; $('result').hidden = true; $('start').hidden = false; $('pasteBox').hidden = true; $('fJob').value = ''; $('fPlace').value = ''; window.scrollTo({ top: 0 }); };

$('jobList').innerHTML = TITLES.map(t => `<option value="${esc(t.title)}">`).join('');
$('placeList').innerHTML = ['Remote', ...CITIES.map(c => c.name)].map(n => `<option value="${esc(n)}">`).join('');
function showMsg(m) { $('startMsg').textContent = m; $('startMsg').hidden = !m; }
let tt; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 1800); }

window.JobFinder = { readFiles };   // for testing with sample files
try { localStorage.removeItem('jobfinder.v1'); } catch (e) {}
restore();
