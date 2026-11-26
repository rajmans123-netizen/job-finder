// Job Finder: the page. Reads the resume file on the phone (pdf.js for PDF, mammoth for Word), lets the person fix what it read,
// and builds job-site search links. Only the chosen titles, skills, city and filters are saved (localStorage), never the resume.
import { readResume, searchLinks, booleanText, CITIES, TITLES } from './parse.js';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const MAMMOTH = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
const KEY = 'jobfinder.v1';
const $ = id => document.getElementById(id);
const SITE_DOT = { li: '#0A66C2', nk: '#275DF5', in: '#2557A7', gj: '#34A853', fi: '#6E00BE' };
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let S = null;   // { titles, also, skills, picked, years, yearsFrom, city, remote, age, raw }

// ---------- reading files
const loaded = {};
function loadScript(src) {
  return loaded[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load the reader. Check your internet and try again.')); document.head.appendChild(s); });
}
async function pdfText(buf) {
  await loadScript(PDFJS);
  const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const doc = await lib.getDocument({ data: buf }).promise, pages = [];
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
async function docxText(buf) { await loadScript(MAMMOTH); return (await window.mammoth.extractRawText({ arrayBuffer: buf })).value; }

async function readFile(file) {
  showMsg(''); $('reading').hidden = false; $('readingText').textContent = 'Reading your resume…';
  try {
    const name = (file.name || '').toLowerCase(), type = file.type || '';
    let text;
    if (type === 'application/pdf' || name.endsWith('.pdf')) text = await pdfText(await file.arrayBuffer());
    else if (name.endsWith('.docx') || type.includes('wordprocessingml')) text = await docxText(await file.arrayBuffer());
    else if (name.endsWith('.doc')) throw new Error('This is an old Word file (.doc). Open it in Word or Google Docs, save it as PDF or .docx, and pick that.');
    else if (type.startsWith('image/')) throw new Error("That's a photo. Pick the PDF or Word file of your resume, or paste its text.");
    else text = await file.text();
    if (!text || text.replace(/\s/g, '').length < 80) throw new Error("This file has no text to read. It's probably a scan or a photo saved as PDF. Paste the text instead, or just type your role.");
    show(readResume(text), text);
  } catch (e) { showMsg(e.message || 'Could not read that file. Try the PDF, or paste the text.'); }
  finally { $('reading').hidden = true; $('file').value = ''; }
}

// ---------- state and saving
function show(r, raw) {
  S = { titles: r.titles.slice(), also: r.also.slice(), skills: r.skills.slice(0, 10), picked: [], years: r.years, yearsFrom: r.yearsFrom, city: r.city, remote: false, age: '7', raw: raw || '' };
  if (!S.titles.length) { S.titleNote = r.found.length || r.also.length ? 'pick one below' : 'type the job you want'; }
  render(); $('start').hidden = true; $('result').hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' });
}
function save() { try { const { raw, ...keep } = S; localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) {} }
function restore() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.titles)) { S = { ...s, raw: '' }; render(); $('start').hidden = true; $('result').hidden = false; $('readHead').textContent = 'Your saved search'; } } catch (e) {}
}

// ---------- drawing
function yearsLabel(y) { return y === 0 ? 'Fresher' : y >= 16 ? '15+ years' : y === 1 ? '1 year' : `${y} years`; }
function render() {
  // titles
  $('titles').innerHTML = S.titles.map((t, i) => `<button type="button" class="chip on" data-i="${i}">${esc(t)} <span class="x" aria-label="remove">×</span></button>`).join('') || '<span class="note warn" style="margin:0">Add the job you want below.</span>';
  $('titleNote').textContent = S.titles.length ? '' : (S.titleNote || '');
  const also = S.also.filter(t => !S.titles.includes(t));
  $('also').innerHTML = also.map(t => `<button type="button" class="chip add" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  $('alsoLbl').hidden = $('also').hidden = !also.length;
  // experience
  const yRound = S.years == null ? null : Math.min(16, Math.floor(S.years));
  $('years').innerHTML = (S.years == null ? '<option value="" selected>Pick one</option>' : '') + Array.from({ length: 17 }, (_, y) => `<option value="${y}"${y === yRound ? ' selected' : ''}>${yearsLabel(y)}</option>`).join('');
  const yn = { dates: `Worked out from the dates in your resume${S.years && S.years % 1 ? ` (${S.years} years)` : ''}.`, said: 'From what your resume says.', guess: "From the dates it found. Check it's right.", fresher: 'Your resume says fresher.', none: '' }[S.yearsFrom] ?? '';
  $('yearsNote').textContent = S.years == null ? "Couldn't find your work dates. Pick your experience." : yn;
  $('yearsNote').className = 'note' + (S.years == null || S.yearsFrom === 'guess' ? ' warn' : '');
  // city
  $('city').innerHTML = `<option value="">Anywhere in India</option>` + CITIES.map(c => `<option${c.name === S.city ? ' selected' : ''}>${c.name}</option>`).join('');
  $('city').disabled = S.remote; $('remote').checked = S.remote;
  // age
  for (const b of $('age').children) b.classList.toggle('on', b.dataset.v === S.age);
  // skills
  $('skillsPart').hidden = !S.skills.length;
  $('skills').innerHTML = S.skills.map(s => `<button type="button" class="chip${S.picked.includes(s) ? ' on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  renderJobs(); save();
}
function renderJobs() {
  const ageTxt = { '1': 'last 24 hours', '3': 'last 3 days', '7': 'last week', any: 'any time' }[S.age];
  const where = S.remote ? 'Remote' : S.city || 'All India', exp = S.years == null ? '' : ` · ${yearsLabel(Math.min(16, Math.floor(S.years)))}`;
  $('jobs').innerHTML = S.titles.map(t => {
    const links = searchLinks({ title: t, city: S.city, remote: S.remote, years: S.years, age: S.age, skills: S.picked });
    return `<div class="job"><div class="top"><b>${esc(t)}${S.picked.length ? ` <span style="font-weight:600;opacity:.85">+ ${esc(S.picked.join(', '))}</span>` : ''}</b><small>${esc(where)}${esc(exp)} · posted ${ageTxt}</small></div><div class="sites">`
      + links.map((l, i) => `<a class="site${i === links.length - 1 && links.length % 2 ? ' wide' : ''}" href="${esc(l.url)}" target="_blank" rel="noopener"><i style="background:${SITE_DOT[l.key]}"></i><span>${l.site}</span>${ARROW}</a>`).join('') + '</div></div>';
  }).join('') || '<div class="card note">Add a job title above to get your searches.</div>';
  $('bool').textContent = S.titles.length ? booleanText(S.titles, S.picked.length ? S.picked : S.skills.slice(0, 3)) : '';
  $('rawBox').hidden = !S.raw; $('raw').textContent = (S.raw || '').slice(0, 4000);
}

// ---------- events
$('file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) readFile(f); });
$('showPaste').onclick = () => { $('pasteBox').hidden = false; $('pasteText').focus(); };
$('readPaste').onclick = () => { const t = $('pasteText').value; if (t.replace(/\s/g, '').length < 40) return showMsg('Paste a bit more of your resume, or just type your role.'); show(readResume(t), t); };
$('typeRole').onclick = () => { show({ titles: [], also: [], found: [], skills: [], years: null, yearsFrom: null, city: null }); $('readHead').textContent = 'Your search'; setTimeout(() => $('addInput').focus(), 300); };
$('titles').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const [t] = S.titles.splice(+b.dataset.i, 1); if (!S.also.includes(t)) S.also.unshift(t); render(); };
$('also').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; if (S.titles.length >= 4) return toast('Up to 4 job titles at a time'); S.titles.push(b.dataset.t); render(); };
$('addForm').onsubmit = e => {
  e.preventDefault(); let t = $('addInput').value.trim().replace(/\s+/g, ' ');
  if (!t) return; const known = TITLES.find(x => x.title.toLowerCase() === t.toLowerCase()); if (known) t = known.title;
  else t = t.replace(/\b\w/g, c => c.toUpperCase());
  if (!S.titles.includes(t)) { if (S.titles.length >= 4) return toast('Up to 4 job titles at a time'); S.titles.push(t); }
  $('addInput').value = ''; render();
};
$('years').onchange = e => { S.years = e.target.value === '' ? null : +e.target.value; S.yearsFrom = 'picked'; render(); };
$('city').onchange = e => { S.city = e.target.value || null; render(); };
$('remote').onchange = e => { S.remote = e.target.checked; render(); };
$('age').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { S.age = b.dataset.v; render(); } };
$('skills').onclick = e => {
  const b = e.target.closest('[data-s]'); if (!b) return; const s = b.dataset.s;
  if (S.picked.includes(s)) S.picked = S.picked.filter(x => x !== s); else if (S.picked.length >= 2) return toast('Two skills at most, or the searches get too narrow'); else S.picked.push(s);
  render();
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('bool').textContent); toast('Copied'); } catch (e) { const r = document.createRange(); r.selectNodeContents($('bool')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Selected: copy it'); } };
$('share').onclick = async () => {
  const url = location.origin + location.pathname, text = 'Free job finder: pick your resume and it opens the right searches on LinkedIn, Naukri and Indeed. Your resume never leaves your phone.';
  try { if (navigator.share) await navigator.share({ title: 'Job Finder', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Link copied'); } } catch (e) {}
};
$('again').onclick = () => { try { localStorage.removeItem(KEY); } catch (e) {} S = null; $('result').hidden = true; $('start').hidden = false; $('pasteBox').hidden = true; $('readHead').textContent = 'What it read from your resume'; window.scrollTo({ top: 0 }); };

function showMsg(m) { $('startMsg').textContent = m; $('startMsg').hidden = !m; }
let tt; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 1800); }

window.JobFinder = { readFile };   // for testing with a sample file
restore();
