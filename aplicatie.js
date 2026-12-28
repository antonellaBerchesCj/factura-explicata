import { citeste, variante } from './cititor.js';
import { analizeaza as analizeazaCurent, lei, nr, zi, EXPLICATII as EX_CURENT, GRUPE as GR_CURENT } from './reguli.js';
import { citesteApa, analizeazaApa, EXPLICATII_APA, GRUPE_APA } from './apa.js';
import { citesteGaz, analizeazaGaz, EXPLICATII_GAZ } from './gaz.js';
import { inseamna, citesteBloc, analizeazaBloc, preturiBloc, EXPLICATII_BLOC, GRUPE_BLOC, CE_GRUPE_BLOC } from './bloc.js';
import { preturi, detaliu } from './preturi.js';
import { FELURI, CAMPURI, JUDETE, AJUTOR, MINIM, greseala, construieste, verificaManual } from './manual.js';
import { tipScris, tipFactura, regim, TEXT_REGIM } from './tip.js';
import { ACTUALIZAT } from './tarife.js';

const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// textul, cu link spre lege oriunde apare „OUG 12/2026”
const lege = s => esc(s).replace(/OUG (?:nr\. ?)?12\/2026/g, t => `<a href="https://legislatie.just.ro/public/DetaliiDocument/308129" target="_blank" rel="noopener noreferrer">${t}</a>`);
// Culorile graficului: [culoarea, culoarea textului scris pe ea]
const PL = (n, t) => [`var(--p${n})`, t], ALB = '#fff', NEGRU = '#06222e';
const CUL = { furnizor: PL(1, ALB), gaz: PL(1, ALB), apa: PL(1, ALB), retea: PL(2, NEGRU), canal: PL(2, NEGRU), taxe: PL(3, NEGRU), fix: PL(7, NEGRU), corectii: PL(4, ALB), altele: PL(8, NEGRU), tva: PL(5, ALB), b_apa: PL(1, ALB), b_gunoi: PL(2, NEGRU), b_util: PL(3, NEGRU), b_admin: PL(4, ALB), b_fond: PL(5, ALB), b_comision: PL(7, NEGRU), b_altele: PL(8, NEGRU) };
const SCURT = { furnizor: 'Energie', gaz: 'Gaz', apa: 'Apă', retea: 'Rețea', canal: 'Canal', taxe: 'Taxe', fix: 'Servicii', corectii: 'Corecții', altele: 'Altele', tva: 'TVA', b_apa: 'Apă', b_gunoi: 'Salubritate', b_util: 'Utilități', b_admin: 'Administrare', b_fond: 'Fonduri', b_comision: 'Comision', b_altele: 'Altele' };
const GRUPE = { ...GRUPE_BLOC, gaz: 'Gaz, după reduceri', ...GRUPE_APA, ...GR_CURENT }, eApa = f => f?.fel === 'apa', eGaz = f => f?.fel === 'gaz', eBloc = f => f?.fel === 'bloc', FEL = f => (eApa(f) ? 'apă' : eGaz(f) ? 'gaze' : eBloc(f) ? 'întreținere' : 'curent'), explica = a => (eApa(f) ? EXPLICATII_APA : eGaz(f) ? EXPLICATII_GAZ : eBloc(f) ? EXPLICATII_BLOC : EX_CURENT)[a.tip];
const CEG = { ...CE_GRUPE_BLOC, furnizor: 'curentul folosit, la prețul din contract', retea: 'drumul până la casa ta', taxe: 'sume cerute prin lege', tva: 'taxă către stat', gaz: 'gazul folosit, după reduceri', apa: 'apa trecută prin contor', canal: 'preluarea și curățarea apei folosite', fix: 'nu depind de consum', corectii: 'pentru perioade trecute' };
const analizeaza = (f, x) => (eApa(f) ? analizeazaApa : eGaz(f) ? analizeazaGaz : eBloc(f) ? analizeazaBloc : analizeazaCurent)(f, x), um = f => (eApa(f) || eBloc(f) ? 'm³' : 'kWh');
// Alegem cititorul după felul facturii: asociație, gaze, curent, apoi apă.
const citesteOrice = p => { const b = citesteBloc(p); if (b.eBloc) return b; const c = citeste(p); if (c.gaz) { const g = citesteGaz(p, c); return g.eGaz ? g : c; } if (c.electric || c.litere < 40) return c; const a = citesteApa(p); return a.eApa ? a : c; };
let f = null, r = null, fisier = null, exemplu = false, manual = false, extra = {}, rand = 0;

// ---------- citirea PDF-ului, numai în memorie ----------
let lib;
const pdfjs = () => lib ||= import('./vendor/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.js', import.meta.url).href; return m; });
class Oprire extends Error {}
async function citestePdf(fis) {
  if (fis.size > 20 * 2 ** 20) throw new Oprire('Fișierul are peste 20 MB. Descarcă factura originală din contul tău de client și încearc-o pe aceea.');
  const data = new Uint8Array(await fis.arrayBuffer());
  if (!String.fromCharCode(...data.subarray(0, 1024)).includes('%PDF')) throw new Oprire('Acesta nu este un PDF. Descarcă factura în format PDF din e-mail sau din contul tău de client.');
  let L; try { L = await pdfjs(); } catch { lib = null; throw new Oprire('Cititorul de PDF nu s-a încărcat. Verifică legătura la internet și încearcă din nou.'); }
  const sarcina = L.getDocument({ data, isEvalSupported: false, verbosity: 0 });
  try {
    const d = await sarcina.promise, pagini = [];
    for (let i = 1; i <= Math.min(d.numPages, 20); i++) {
      const c = await (await d.getPage(i)).getTextContent();
      pagini.push(c.items.filter(t => t.str).map(t => ({ s: t.str, x: t.transform[4], y: t.transform[5], w: t.width, h: Math.hypot(t.transform[2], t.transform[3]), rotit: Math.abs(t.transform[1]) > 0.1 })));
    }
    return pagini;
  } catch (e) {
    if (e?.name === 'PasswordException') throw new Oprire('PDF-ul are parolă. Deschide-l, salvează o copie fără parolă și încarcă acea copie.');
    throw new Oprire('PDF-ul nu a putut fi deschis. Descarcă-l din nou din contul tău de client și mai încearcă.');
  } finally { sarcina.destroy(); }
}
function verificaTip(f) {
  if (f.litere < 40) throw new Oprire('PDF-ul conține doar o imagine, fără text, deci nu îl putem citi. Descarcă factura originală din contul tău de client. Poți scrie și cifrele manual.');
  if (f.strain) throw new Oprire('Factura este din Republica Moldova. Aplicația citește doar facturi din România.');
  if (eApa(f) || eGaz(f) || eBloc(f)) return;
  if (f.gaz) throw new Oprire('Pare o factură de gaze, dar nu am găsit rândurile cu consumul și prețul. Verifică dacă PDF-ul are toate paginile.');
  if (!f.electric || !f.eFactura) throw new Oprire('Nu am recunoscut o factură de curent, gaze, apă sau întreținere în acest document.');
}
const spune = t => { $('mesaj').hidden = !t; $('mesaj').textContent = t || ''; };

// ---------- pornire ----------
function alege(fis) { if (!fis) return; fisier = fis; $('nume').textContent = fis.name; $('sub').textContent = 'Apasă pe buton ca să o citim. Poți alege și alt fișier.'; $('genereaza').disabled = false; spune(''); pdfjs().catch(() => { lib = null; }); }
$('fisier').onchange = e => alege(e.target.files[0]);
for (const t of ['dragover', 'dragleave', 'drop']) $('zona').addEventListener(t, e => { e.preventDefault(); $('zona').classList.toggle('peste', t === 'dragover'); if (t === 'drop') alege(e.dataTransfer.files[0]); });
for (const t of ['dragover', 'drop']) addEventListener(t, e => e.preventDefault());
$('form').onsubmit = async e => {
  e.preventDefault(); if (!fisier) return;
  const b = $('genereaza'), al = ++rand; b.disabled = true; b.textContent = 'Citim factura…'; spune('');
  try { const pg = await citestePdf(fisier), n = citesteOrice(pg); if (al !== rand) return; n.tipScris = tipScris(pg); n.universal = regim(pg, n); if (n.tipScris?.est && !n.tipScris.reg && !n.citire) n.citire = 'estimat'; verificaTip(n); porneste(n); }
  catch (er) { if (al === rand) { $('rez').hidden = true; $('intro').hidden = false; spune(er instanceof Oprire ? er.message : 'Factura nu a putut fi citită. Verifică dacă este PDF-ul original de la furnizor.'); } if (!(er instanceof Oprire)) console.error(er.message); }
  finally { b.disabled = !fisier; b.textContent = 'Generează explicația'; }
};
$('exemplu').onclick = async () => { rand++; const { EXEMPLU: p } = await import('./exemplu.js'); spune(''); const n = citeste(p); n.tipScris = tipScris(p); n.universal = regim(p, n); porneste(n, { exemplu: 'Exemplu cu o factură reală, fără date personale · Electrica Furnizare' }); };
$('manual').onclick = () => { rand++; spune(''); porneste({ randuri: [] }, { manual: true }); };
function ajutor() {
  const ap = eApa(f), ga = eGaz(f), bl = eBloc(f);
  $('ajutorCurent').hidden = ap || ga || bl; $('ajutorBloc').hidden = !bl; $('tpret').textContent = bl ? 'Lei' : 'Lei, fără TVA'; $('ajutorApa').hidden = !ap; $('ajutorGaz').hidden = !ga;
}
function porneste(n, o = {}) {
  f = n; exemplu = o.exemplu || false; manual = !!o.manual; extra = {};
  ajutor();
  if (manual) campuri(); else $('campuri').textContent = '';
  arata(); $('rez').hidden = false; $('intro').hidden = true;
  const t = manual ? $('datesec') : $('rez');
  t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  (manual ? $('feluri').querySelector(':checked') : $('rez')).focus({ preventScroll: true });
}
$('sterge').onclick = () => { rand++; f = r = fisier = null; extra = {}; $('form').reset(); $('rez').hidden = true; $('intro').hidden = false; $('campuri').textContent = $('ver').textContent = $('ok').textContent = $('nu').textContent = $('tb').textContent = $('tf').textContent = $('ctx').textContent = $('total').textContent = $('fraza').textContent = $('cifre').textContent = $('legenda').textContent = $('pie').textContent = '';
  $('nume').textContent = 'Alege factura PDF'; $('sub').textContent = 'sau trage fișierul aici'; $('genereaza').disabled = true; spune(''); scrollTo({ top: 0 }); $('fisier').focus(); };

// ---------- câmpuri ----------
const numar = (s, intreg) => { s = s.trim(); if (!s) return undefined; const v = variante(s.replace(/[^\d.,\-−]/g, '')); if (!v.length || !isFinite(v[0].n) || !/\d/.test(s)) return undefined; return (intreg ? v[0] : v.at(-1)).n; };
const azi = () => { const d = new Date(), z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
// Doar pentru „Nu am PDF, scriu cifrele”.
let felMan = 'curent';
const listaCampuri = () => CAMPURI[felMan].slice().sort((a, b) => (b[3] || 0) - (a[3] || 0));
function campuri() {
  const jud = Object.entries(JUDETE).flatMap(([z, l]) => l.split(', ').map(j => [j, z])).sort((x, y) => x[0].localeCompare(y[0], 'ro')), op = (t, L) => `<option value="">${t}</option>${L.map(([a, b]) => `<option value="${b}">${a}</option>`).join('')}`;
  const acum = new Date(), luni = Array.from({ length: 24 }, (_, i) => new Date(acum.getFullYear(), acum.getMonth() - i, 1).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' }));
  $('feluri').innerHTML = FELURI.map(([k, l]) => `<label><input type="radio" name="felman" value="${k}"${k === felMan ? ' checked' : ''}><span>${l}</span></label>`).join('');
  $('ajutman').textContent = AJUTOR[felMan];
  $('campuri').innerHTML = listaCampuri().map(([k, l, t, ob, ex]) => `<label>${l}${ob ? '' : ' <span class="mut" style="font-weight:400">opțional</span>'}${t === 'j' ? `<select id="c_${k}">${op('Alege județul', jud)}</select>`
    : t === 'm' ? `<select id="c_${k}">${op('Alege luna', luni.map(x => [x, x]))}</select>`
    : `<input id="c_${k}" ${t === 'd' ? `type="date" min="${MINIM[felMan]}" max="${azi()}"` : `inputmode="decimal" autocomplete="off"${ex ? ` placeholder="${ex}"` : ''}`}>`}</label>`).join('');
  spuneMan('');
}
$('feluri').onchange = e => { felMan = e.target.value; campuri(); ascundeRezultat(); $('feluri').querySelector(':checked').focus(); };
const ascundeRezultat = () => document.querySelectorAll('#rez > section').forEach(x => { x.hidden = x.id !== 'datesec'; });
const spuneMan = (t, camp) => {
  $('mesajman').textContent = t; $('mesajman').hidden = !t;
  document.querySelectorAll('#campuri [aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  if (camp) { ascundeRezultat(); $('c_' + camp).setAttribute('aria-invalid', 'true'); $('c_' + camp).focus(); }
};
$('renunta').onclick = () => $('sterge').click();
$('fman').onsubmit = e => {
  e.preventDefault();
  const n = {};
  for (const [k, l, t, ob] of listaCampuri()) {
    const s = $('c_' + k).value.trim(), v = 'djm'.includes(t) ? s : numar(s, t !== 'p');
    if (!s && $('c_' + k).validity.badInput) return spuneMan(`Data nu este completă la „${l}”.`, k);
    if (!s) { if (ob) return spuneMan(t === 'j' ? 'Alege județul. Din el aflăm tariful de distribuție.' : t === 'm' ? 'Alege luna.' : `Completează „${l}”.`, k); continue; }
    if (v === undefined) return spuneMan(`La „${l}”, scrie doar cifre.`, k);
    n[k] = v;
  }
  const g = greseala(felMan, n, azi()); if (g) return spuneMan(...g);
  spuneMan('');
  extra = felMan === 'curent' ? { pretEnergie: n.pret } : {};
  f = construieste(felMan, n);
  ajutor(); arata();
  $('datesec').nextElementSibling.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
};

// ---------- graficul rotund ----------
// Feliile mari au textul pe ele. La cele mici, textul stă lângă cerc.
function pie(g, s, pc) {
  const X = 250, Y = 190, R = 145, pct = (u, d) => [X + d * Math.sin(u), Y - d * Math.cos(u)], z = p => p.map(a => a.toFixed(1)).join(' ');
  let u = 0; const mici = [];
  const felii = g.map(([k, v]) => {
    const q = v / s, u0 = u, m = u0 + q * Math.PI, [cul, txt] = CUL[k]; u += q * 2 * Math.PI;
    const forma = q > 0.999 ? `<circle cx="${X}" cy="${Y}" r="${R}" style="fill:${cul}"/>` : `<path d="M${X} ${Y}L${z(pct(u0, R))}A${R} ${R} 0 ${q > 0.5 ? 1 : 0} 1 ${z(pct(u, R))}Z" style="fill:${cul}"/>`;
    let t = '';
    if (q >= 0.13) { const [x, y] = q > 0.999 ? [X, Y] : pct(m, R * (q > 0.4 ? 0.52 : q > 0.24 ? 0.56 : 0.64)); t = `<text x="${x.toFixed(1)}" y="${(y - 5).toFixed(1)}" style="fill:${txt}">${SCURT[k]}</text><text class="pc" x="${x.toFixed(1)}" y="${(y + 21).toFixed(1)}" style="fill:${txt}">${pc(v)}</text>`; }
    else mici.push({ k, v, m, dr: m < Math.PI, y: pct(m, R + 24)[1] });
    return `<g><title>${GRUPE[k]}: ${esc(lei(v))}, ${pc(v)} din total</title>${forma}${t}</g>`;
  }).join('');
  let afara = '';
  for (const dr of [true, false]) {
    const L = mici.filter(a => a.dr === dr).sort((a, b) => a.y - b.y), H = 46;
    L.forEach((a, i) => { a.y = Math.max(a.y, i ? L[i - 1].y + H : 22); });
    for (let i = L.length - 1, max = 352; i >= 0; i--, max -= H) L[i].y = Math.min(L[i].y, max);
    for (const a of L) {
      const h = a.y - Y, x0 = Math.sqrt(Math.max(0, (R + 16) ** 2 - Math.min(Math.abs(h) , R + 16) ** 2)), x = X + (dr ? 1 : -1) * Math.max(x0, Math.abs(pct(a.m, R)[0] - X) + 10, 34), an = dr ? 'start' : 'end';
      afara += `<line x1="${pct(a.m, R - 4)[0].toFixed(1)}" y1="${pct(a.m, R - 4)[1].toFixed(1)}" x2="${(x + (dr ? -3 : 3)).toFixed(1)}" y2="${a.y.toFixed(1)}"/><g class="af"><text style="text-anchor:${an}" x="${x.toFixed(1)}" y="${(a.y - 2).toFixed(1)}">${SCURT[a.k]}</text><text class="pc" style="text-anchor:${an}" x="${x.toFixed(1)}" y="${(a.y + 19).toFixed(1)}">${pc(a.v)}</text></g>`;
    }
  }
  return `<svg viewBox="0 0 500 380" role="img" aria-label="${esc(`Din ce e formată factura: ${g.map(([k, v]) => `${GRUPE[k]} ${pc(v)}`).join(', ')}`)}">${felii}${afara}</svg>`;
}

// ---------- rezultat ----------
function arata() {
  if (!f) return;
  r = analizeaza(f, { ...extra, zona: f.zona });
  if (manual) r = verificaManual(f, r);
  const plin = r.totalLuna != null || r.R.length, ver = r.C.filter(c => c.stare === 'verifica'), ok = r.C.filter(c => c.stare === 'ok'), nu = r.C.filter(c => c.stare === 'nu');
  document.querySelectorAll('#rez > section').forEach(s => { s.hidden = s.id === 'datesec' ? !manual : !plin && manual; });
  $('ctx').textContent = [exemplu, f.furnizor && !exemplu && f.furnizor, f.numar && `factura ${f.numar}`, f.luna ? f.luna : f.deLa && f.panaLa && `${zi(f.deLa)} – ${zi(f.panaLa)}`, !f.deLa && f.emisa && `din ${zi(f.emisa)}`].filter(Boolean).join(' · ');
  $('fel').textContent = eBloc(f) ? 'Întreținere bloc' : eGaz(f) ? 'Factură de gaze' : eApa(f) ? (f.randuri.some(a => a.tip === 'canalizare') ? 'Factură de apă și canalizare' : 'Factură de apă') : 'Factură de curent electric';
  if (manual) $('fel').textContent += ', din cifrele tale';
  const tip = manual ? null : tipFactura(f, r);
  $('tip').hidden = !tip; $('tip').innerHTML = tip ? `<b>${esc(tip[0])}</b><span>${esc(tip[1])}</span>` : '';
  const su = manual || f.fel ? null : TEXT_REGIM[f.universal || 'neclar'], suVechi = f.universal === 'da' && f.panaLa && f.panaLa < '2026-01-01' ? ' Factura este veche. Verifică pe una nouă dacă ești tot în serviciul universal.' : '';
  $('su').hidden = !su; $('su').className = f.universal === 'da' ? 'tare' : ''; $('su').innerHTML = su ? `<b>${esc(su[0])}</b><span>${esc(su[1] + suVechi)}</span>` : '';
  $('total').textContent = r.totalPlata != null ? lei(r.totalPlata) : 'Nu am găsit suma';
  const vechi = r.totalPlata != null && r.totalLuna != null ? Math.round((r.totalPlata - r.totalLuna) * 100) / 100 : 0;
  // bani plătiți în plus sau în avans, scăzuți acum
  const credit = vechi < -0.05 && !r.scazut && !f.doarRegularizare && r.totalLuna > 0, tp = r.totalPlata;
  $('soc').hidden = f.doarRegularizare || !r.totalLuna || Math.abs(vechi) <= 0.05;
  $('soc').innerHTML = [['Costul acestei facturi', r.totalLuna], [vechi > 0 ? 'Sume mai vechi' : f.sold < 0 ? 'Aveai deja la furnizor' : 'Sume scăzute', vechi], ['De plată', tp]].map(([a, b], i) => `<div><span>${a}</span><b>${i === 1 ? (b > 0 ? '+ ' : '− ') : ''}${esc(lei(i === 1 ? Math.abs(b) : b || 0))}</b></div>`).join('');
  $('fraza').textContent = [
    r.totalPlata != null && r.totalPlata < 0 && !credit ? 'Suma este negativă: furnizorul îți datorează bani sau îi scade din facturile viitoare.' : '',
    r.scazut ? `Consumul din această perioadă costă ${lei(r.costConsum)}, dar ${lei(-r.scazut)} fuseseră deja facturați pe estimare și se scad.` : r.totalLuna == null ? '' : f.doarRegularizare ? `Factura aceasta este doar o corecție de ${lei(r.totalLuna)}.${vechi > 0.05 ? ` Restul de ${lei(vechi)} vine din facturi mai vechi.` : ''}` : vechi > 0.05 ? `Din ei, ${lei(r.totalLuna)} sunt pentru perioada aceasta, iar ${lei(vechi)} sunt sume mai vechi sau suplimentare.` : credit ? `${tp > 0 ? `Mai ai de plată ${lei(tp)}.` : tp < 0 ? `Nu ai nimic de plătit acum, iar ${lei(-tp)} îți rămân la furnizor.` : 'Nu ai nimic de plătit acum.'} Factura costă ${lei(r.totalLuna)}, dar ${f.sold < 0 ? `aveai deja ${lei(-vechi)} la furnizor, dintr-o plată în plus sau în avans` : `s-au scăzut ${lei(-vechi)}`}.` : vechi < -0.05 ? `Perioada aceasta costă ${lei(r.totalLuna)}, din care s-au scăzut ${lei(-vechi)}.` : r.estimat && f.totalLuna == null ? 'Este o estimare din consum și din tarifele cunoscute de noi.' : manual ? 'Este un calcul din cifrele scrise de tine.' : eBloc(f) ? 'Este partea ta din cheltuielile blocului.' : f.sold == null ? 'Nu am găsit pe factură sume vechi de plată.' : 'Toată suma este pentru perioada aceasta. Nu ai sume vechi de plată.',
    f.scadenta && !(tp != null && tp <= 0) ? `Termen de plată: ${zi(f.scadenta)}.` : ''].filter(Boolean).join(' ');
  $('cifre').innerHTML = [['Consum pe zi', r.peZi > 0 && `${nr(r.peZi, 1)} kWh`], ['Cost pe zi', !f.doarRegularizare && r.leiZi > 0 && lei(r.leiZi)], ['Reducere prin lege, deja scăzută', r.casa > 0 && lei(r.casa), r.casa > 0 && r.totalLuna > 0 && !r.scazut ? `Statul ${f.panaLa && (eGaz(f) ? f.panaLa >= '2026-04-01' : false) ? 'limitează' : 'limita'} prețul. Fără această regulă, factura ar fi costat ${lei(Math.round((r.totalLuna + r.casa) * 100) / 100)}.` : 'Statul a limitat prețul. Suma este scăzută deja din total.'], ['Partea fixă, cu TVA', r.fix > 0 && lei(r.fix)], ['Partea fixă din total', r.fix > 0 && r.totalLuna > 0 && `${Math.round(r.fix / r.totalLuna * 100)}%`]].filter(a => a[1]).map(([a, b, c]) => `<div${c ? ' class="lat"' : ''}><dt>${a}</dt><dd>${esc(b)}</dd>${c ? `<dd class="ex">${esc(c).replace(/ lei/g, "\u00a0lei")}</dd>` : ''}</div>`).join('');
  // prețurile: contract, stat, 2027
  const P = eBloc(f) ? preturiBloc(f, r) : preturi(f, r); $('preturi').hidden = !P; $('an27').hidden = true;
  if (P) {
    $('mari').innerHTML = P.mari.map(([a, b, c, d]) => `<div><span>${a}</span><b>${esc(b)}</b><small>${esc(c)}</small>${d ? `<small class="ft">${esc(d)}</small>` : ''}</div>`).join('');
    const rn = o => `<li><div class="cap2"><h4>${lege(o.nume)}</h4><div class="pr"><b>${esc(o.suma)}</b>${o.cuTva ? '<span>fără TVA</span>' : ''}${o.proc ? `<span>${o.proc}</span>` : ''}</div></div><p>${lege(o.ce)}</p>`
      + `<dl class="det">${[['Include', o.include], ['Preț', [o.pret, o.mc].filter(Boolean).join(', adică ')], ['Calcul', o.calcul], ['Cu TVA', o.cuTva], ...(o.extra || []), ['Din 1 ianuarie 2027', o.nou]].filter(a => a[1]).map(([a, b]) => `<div${o.schimba && /2027/.test(a) ? ' class="sch"' : ''}><dt>${esc(a)}</dt><dd>${lege(b[0].toUpperCase() + b.slice(1))}</dd></div>`).join('')}</dl>${o.link ? `<p class="sm"><a href="${esc(o.link)}" target="_blank" rel="noopener noreferrer">Detalii pe eon.ro</a> · <a href="${esc(o.iesire)}" target="_blank" rel="noopener noreferrer">Ieșire din contract</a></p>` : ''}${o.factura ? `<p class="mut sm">${lege(o.factura)}</p>` : ''}</li>`;
    $('grp').innerHTML = P.grup.map(([t, su, l, c]) => `<div class="${c}"><h3>${t}</h3><p class="mut">${su}</p><ul>${l.map(rn).join('')}</ul></div>`).join('');
    const A = P.anNou; $('an27').hidden = !A;
    const lst = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} și ${l.at(-1)}` : l[0]);
    $('ef').innerHTML = !A ? '' : `<h2>${A.veche ? 'Ce s-a schimbat de la factura ta până în 2027' : 'Ce se schimbă din 1 ianuarie 2027'}</h2><div class="nus">${tarifulMeu(A)}</div>`
      + `<p>${A.veche ? `Factura ta este din ${A.cand}. ${A.motive.length ? `De atunci ${lst(A.motive)}. ` : ''}` : 'Se schimbă tarifele fixate de stat, mai ales distribuția și transportul. '}Mai jos vezi fiecare schimbare și cât înseamnă la consumul tău de ${A.consum} kWh.</p><p class="mut sm">Prețurile pe kWh și diferențele sunt fără TVA. TVA are rândul ei. Tarifele noi sunt aprobate de <a href="https://anre.ro/proiecte-de-ordin-privind-aprobarea-tarifelor-de-transport-distributie-al-a-energiei-electrice-aplicabile-de-la-01-ianuarie-2027/" target="_blank" rel="noopener noreferrer">ANRE</a>, autoritatea pentru energie.</p>`
      + `<div class="an">${A.grupe.map(g => `<div><h4>${g.t}</h4><ul>${g.l.map(([a, b, c, d]) => `<li><div><b>${esc(a)}</b><span class="mut">${esc(b)}</span>${d ? `<span class="mut sm">${esc(d)}</span>` : ''}</div>${c ? `<b class="su">${esc(c)}</b>` : ''}</li>`).join('')}</ul></div>`).join('')}</div>`;
    $('notapret').textContent = P.nota;
  }
  // graficul rotund
  const g = Object.entries(r.G).filter(([, v]) => v > 0), s = g.reduce((a, b) => a + b[1], 0);
  $('impartire').hidden = !g.length;
  $('tpie').textContent = r.totalLuna != null && Math.abs(s - r.totalLuna) < 0.06 ? `Din ce e format costul de ${lei(r.totalLuna)}` : 'Din ce e format costul';
  $('npie').textContent = r.tva ? 'Fiecare cost este fără TVA. TVA apare separat, iar împreună dau costul întreg.' : '';
  const ord = Object.keys(GRUPE); g.sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0]));
  const pc = v => (v / s < 0.01 ? 'sub 1%' : `${Math.round(v / s * 100)}%`);
  $('pie').innerHTML = g.length ? pie(g, s, pc) : '';
  $('legenda').innerHTML = g.map(([k, v]) => `<div style="border-color:${CUL[k][0]}">${GRUPE[k]}<b>${esc(lei(v))}</b><span class="mut sm">${pc(v)} din total</span><span class="mut sm ce">${k === 'furnizor' && r.R.some(a => a.tip === 'limitare' || (a.tip === 'energie' && /oug/i.test(a.nume))) ? 'curentul folosit, la prețul plafonat prin lege' : CEG[k] || ''}</span></div>`).join('');
  // verificări
  $('tver').textContent = ver.length ? (ver.length === 1 ? 'Un lucru merită verificat' : `${ver.length} lucruri merită verificate`) : ok.length ? '' : 'Avem prea puține cifre pentru verificări';
  const av = [f.prosumator && 'Factura pare de prosumator. Compensarea energiei livrate are reguli separate, pe care nu le verificăm.', f.locuri > 1 && `Factura conține ${f.locuri} locuri de consum. Rezultatul poate amesteca datele lor.`].filter(Boolean);
  $('ver').innerHTML = av.map(a => `<div class="ck"><h3>Atenție la acest tip de factură</h3><p>${esc(a)}</p></div>`).join('') + ver.map(c => `<article class="ck"><h3>${esc(c.titlu)}${c.dif > 0.05 ? `<span>circa ${esc(lei(c.dif))}</span>` : ''}</h3><p>${lege(c.text)}</p>${c.normal ? `<p><b>Poate fi normal.</b> ${lege(c.normal)}</p>` : ''}${c.faci ? `<p><b>Ce poți face.</b> ${lege(c.faci)}</p>` : ''}</article>`).join('');
  $('rau').hidden = !ver.length && !av.length && ok.length > 0;
  if (!ver.length && av.length) $('tver').textContent = 'De știut';
  $('okb').hidden = !ok.length; $('nub').hidden = !nu.length;
  const li = c => `<li><b>${esc(c.titlu)}</b>${lege(c.text)}</li>`; $('ok').innerHTML = ok.map(li).join(''); $('nu').innerHTML = nu.map(li).join('');
  // tabel
  $('pasi').hidden = !r.R.length;
  $('notacalc').textContent = f.doarRegularizare ? 'Am adunat toate rândurile cu plus și cu minus, apoi TVA.' : r.estimat ? 'Nu avem rândurile facturii, așa că le-am calculat din consum și din tarifele cunoscute de noi. Factura ta poate avea și alte costuri.' : eBloc(f) ? (manual ? 'Adunăm sumele scrise de tine.' : 'Înmulțim cantitatea cu prețul la fiecare rând, apoi adunăm.') : eApa(f) || eGaz(f) ? 'Înmulțim cantitatea cu prețul, adunăm, apoi adăugăm TVA la fiecare rând.' : 'Înmulțim consumul cu fiecare preț, adunăm, apoi adăugăm TVA.';
  const uni = a => eBloc(f) ? ({ pers: ' persoane', cota: ' (cotă)', ap: ' ap.' }[a.um] || ' ' + a.um) : eApa(f) || eGaz(f) ? (/^(m³|kWh)$/.test(a.um) ? ' ' + a.um : '') : a.tip === 'abonament' && a.q ? '' : ' kWh';
  const vazute = new Set(), per = a => (a.interval ? `${zi(a.interval[0])} – ${zi(a.interval[1])}` : '');
  const descrie = a => {
    const k = a.tip === 'altceva' || a.tip === 'serviciu' ? a.tip + a.nume : a.tip, nou = !vazute.has(k); vazute.add(k);
    const ce = nou ? (eBloc(f) ? EXPLICATII_BLOC[a.tip][1] : detaliu(f, a)) : (eBloc(f) && a.um !== 'm³') || (!a.interval && !eBloc(f)) ? `Tot la „${explica(a)[0]}”, explicat mai sus.` : `La fel ca mai sus, ${a.interval ? 'pentru altă perioadă' : 'pentru alt contor'}.`;
    return [eBloc(f) && !manual && ['apa', 'apacalda', 'canal', 'meteo', 'comisionplata'].includes(a.tip) && inseamna(a) && `Înseamnă: ${inseamna(a)}.`, ce, a.interval && (a.interval[0] !== f.deLa || a.interval[1] !== f.panaLa) && `Perioada: ${per(a)}.`].filter(Boolean).join(' ');
  };
  $('tb').innerHTML = r.R.map(a => { const q = a.q == null || a.um === 'lei' ? '' : nr(a.q, 3) + uni(a), p = a.p == null || a.um === 'lei' ? '' : a.p.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
    return `<tr><td><b>${esc((a.tip === 'serviciu' || eBloc(f)) && a.nume ? a.nume : explica(a)[0])}</b><small>${lege(descrie(a))}</small></td><td>${q}</td><td>${p}</td><td>${nr2(a.v)}</td>${q ? `<td class="calc">${q} × ${p} lei</td>` : ''}</tr>`; }).join('');
  const rd = (a, b, c) => `<tr><td>${a}<small>${esc(c)}</small></td><td></td><td></td><td>${nr2(b)}</td></tr>`, rot0 = Math.round(((r.totalPlata ?? 0) - r.total) * 100) / 100;
  $('tf').innerHTML = r.R.length ? rd(eBloc(f) ? 'Total rânduri' : 'Total fără TVA', r.total, 'Toate rândurile de mai sus, adunate.')
    + (r.tva != null ? rd(r.cota == null ? 'TVA' : `TVA ${nr(r.cota * 100)}%`, r.tva, r.scutit ? 'Taxa către stat. La taxa municipală și la penalități nu se aplică.' : `Taxa către stat, aplicată la toate costurile de mai sus${f.fel === 'apa' ? '' : ', inclusiv la celelalte taxe'}.`) : '')
    + (r.totalLuna != null && !eBloc(f) ? rd(eApa(f) || eGaz(f) ? 'Costul facturii' : 'Costul perioadei', r.totalLuna, r.scazut ? 'Consumul tău, minus sumele estimate deja facturate, cu TVA.' : 'Totalul de mai sus plus TVA. Atât costă factura aceasta, fără sume vechi.') : '')
    + (Math.abs(vechi) > 0.05 ? rd(vechi > 0 ? 'Sume vechi sau suplimentare' : 'Sume scăzute', vechi, vechi > 0 ? 'Facturi mai vechi, care figurau neplătite când a fost emisă factura, sau alte sume adăugate.' : 'Bani plătiți în plus sau reduceri, care se scad acum.') : '')
    + (r.totalPlata != null ? rd('Total de plată', r.totalPlata, eBloc(f) && Math.abs(rot0) > 0.005 && Math.abs(rot0) < 0.51 ? `Suma pe care trebuie să o plătești. Pare rotunjită la leu, cu ${lei(Math.abs(rot0))} ${rot0 > 0 ? 'în plus' : 'în minus'}.` : 'Suma pe care trebuie să o plătești.') : '') : '';
  $('acttar').textContent = eBloc(f) ? 'Verificăm calculele de pe nota de plată, nu și facturile primite de asociație.' : eApa(f) ? 'Prețul apei se aprobă local, deci aplicația nu îl poate compara singură.' : eGaz(f) ? 'Aplicația nu are o listă de tarife pentru gaze. Verifică doar calculele de pe factură.' : `Tarifele din aplicație au fost actualizate la ${ACTUALIZAT}. Unele provin din presă, deci pot conține diferențe față de ordinele ANRE.`;
}
// „Ce preț ai din 1 ianuarie 2027?”: omul scrie prețul, iar noi calculăm factura lui. Prețul rămâne doar în pagină.
// Cât crește 1 kWh și de unde vine: din prețul omului sau din rețea și taxe, pe care le plătește la orice furnizor.
function cresteri(P, d, bani, p, A) {
  const tr = v => v.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 3 }), tva = 0.21, mic = v => Math.abs(v) < 0.002, sens = v => (v > 0 ? 'crește' : 'scade'), tot = d[6], en = P.nou[0] * (1 + tva) - P.acum[0] * (1 + P.acum[5] / P.acum[4]), ab = P.nou[3] * (1 + tva) - P.acum[3] * (1 + P.acum[5] / P.acum[4]), re = tot - en - ab, pc = P.acum[0] > 0 ? Math.round(Math.abs(d[0]) / P.acum[0] * 100) : 0;
  const l = [[en, /plafon/.test(A.motive.join()) ? 'de la energie: prețul tău de acum și plafonarea care s-a încheiat' : 'de la energie, adică de la prețul tău'], [re, 'de la rețea și taxe, pe care le plătești la orice furnizor'], [ab, 'de la abonament']].filter(a => !mic(a[0]));
  return `<p><b>Energia</b> ${mic(d[0]) ? 'rămâne la același preț' : `${sens(d[0])} de la ${tr(P.acum[0])} la ${tr(P.nou[0])} lei pe kWh, fără TVA. Adică ${bani(d[0])} ${d[0] > 0 ? 'în plus' : 'în minus'}${pc && pc <= 100 ? `, cu ${pc}% mai ${d[0] > 0 ? 'mult' : 'puțin'} decât ${A.veche ? 'atunci' : 'acum'}` : ''}`}.</p>`
    + `<p><b>Prețul final</b> ${mic(tot) ? 'rămâne aproape la fel' : `${sens(tot)} cu circa ${bani(tot)} pe kWh, cu TVA`}.${mic(tot) || Math.abs(p.total - p.acum) < 0.5 ? '' : ` La ${A.consum} kWh, înseamnă circa ${esc(lei(Math.abs(Math.round((p.total - p.acum) * 100) / 100)))} ${tot > 0 ? 'în plus' : 'în minus'}.`}</p>`
    + (l.length ? `<p>De unde vine diferența, cu TVA:</p><ul class="lst">${l.map(([v, t]) => `<li><b>${v > 0 ? '+' : '−'}${bani(v)}</b> ${t}</li>`).join('')}</ul>` : '');
}
// De ce suma „de plată” de pe factură diferă de costul cu care comparăm
function dePlata(p, A) {
  const s = r.totalPlata != null && r.totalLuna != null ? Math.round((r.totalPlata - r.totalLuna) * 100) / 100 : 0;
  if (p.acum == null || r.scazut || Math.abs(s) <= 0.05) return '';
  const cost = `Curentul consumat a costat însă ${esc(lei(p.acum))}, deci cu suma aceasta comparăm.`;
  return `<p><b>De ce nu comparăm cu ${esc(lei(r.totalPlata))}?</b> Atât scrie „de plată” pe factură, ${s < 0 ? (f.sold < 0 ? `pentru că s-au scăzut ${esc(lei(-s))} pe care îi aveai deja la furnizor` : `după ce s-au scăzut ${esc(lei(-s))}`) : `pentru că sunt adunați și ${esc(lei(s))}, sume mai vechi sau suplimentare`}. ${cost}</p>`;
}
function bucati(p, A) {
  const P = p.parti, x = v => v.toLocaleString('ro-RO', { minimumFractionDigits: 3, maximumFractionDigits: 3 }), ca = p.mod === 'final';
  const R = [[P.tg ? 'Energia' : 'Energia, cu TG', 'doar curentul consumat'], ['Rețeaua', `distribuție, transport, sistem${P.tg ? ', TG' : ''}`], ['Taxe și contribuții', 'certificate verzi, cogenerare, acciză, CfD'], ['Abonament', 'împărțit la consumul tău'], ['Fără TVA', ''], ['TVA', ''], ['Prețul pentru 1 kWh', 'cu toate costurile și TVA']];
  const rd = R.map(([a, b], i) => (i === 3 && !(P.acum?.[3] > 0 || P.nou[3] > 0) ? '' : `<div role="row"${i === 4 || i === 6 ? ' class="tot"' : ''}><span role="rowheader">${a}${b ? `<small>${b}</small>` : ''}</span>${P.acum ? `<span role="cell">${x(P.acum[i])}</span>` : ''}<span role="cell">${x(P.nou[i])}</span></div>`)).join('');
  const bani = v => { const b = Math.round(Math.abs(v) * 1000) / 10; return `${b.toLocaleString('ro-RO', { maximumFractionDigits: 1 })} ${b === 1 ? 'ban' : b >= 20 && Number.isInteger(b) && (b % 100 > 19 || b % 100 === 0) ? 'de bani' : 'bani'}`; };
  const d = P.acum ? P.nou.map((v, i) => v - P.acum[i]) : null;
  return `<h3 style="margin-top:20px">Din ce e format prețul pe 1 kWh</h3><div class="cmp${P.acum ? '' : ' unu'}" role="table" aria-label="Prețul pe 1 kWh, pe bucăți"><div role="row" class="cap3"><span role="columnheader">lei/kWh</span>${P.acum ? `<span role="columnheader">${A.veche ? 'Atunci' : 'Acum'}</span>` : ''}<span role="columnheader">În 2027</span></div>${rd}<div role="row" class="tot fac"><span role="rowheader">Costul consumului, în lei<small>prețul pentru 1 kWh × ${A.consum} kWh, fără sume vechi</small></span>${P.acum ? `<span role="cell">${nr2(p.acum)}</span>` : ''}<span role="cell">${nr2(p.total)}</span></div></div>`
    + (d ? cresteri(P, d, bani, p, A) : '')
    + `<p class="sm">Prețul energiei ${ca ? '' : 'din ofertă '}este doar o parte din ce plătești. TVA se calculează la toate, deci crește și el când cresc celelalte.</p>`;
}
function tarifulMeu(A) {
  const m = f.meu27, p = A.pers, energie = m?.mod === 'energie' && A.zona, d = p?.acum != null ? Math.round((p.total - p.acum) * 100) / 100 : null, kw = x => `${x.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`;
  const cand = A.veche ? `factura din ${A.cand}` : 'factura aceasta';
  return (p ? `<div id="rez27" tabindex="-1"><p class="mut">Factura ta în 2027, la același consum</p><div class="mari">circa ${esc(lei(p.total))}</div>`
      + '<p class="mut sm"><b>De ce „circa”:</b> certificatele verzi și acciza pentru 2027 nu sunt încă sigure. Diferența ar trebui să fie foarte mică. Suma se schimbă și dacă statul schimbă TVA sau dacă tu consumi mai mult ori mai puțin.</p>'
      + (d != null ? `<p><b>${Math.abs(d) < 0.5 ? 'Aproape la fel' : `Cu ${esc(lei(Math.abs(d)))} mai ${d > 0 ? 'mult' : 'puțin'}`}</b> ${Math.abs(d) < 0.5 ? 'ca' : 'decât'} ${cand}, care a costat ${esc(lei(p.acum))}${p.faraAltele ? ', fără servicii separate și corecții' : ''}.</p>` : '')
      + dePlata(p, A)
      + `<p>1 kWh te costă ${kw(p.fin)} cu TVA (${kw(p.fin / 1.21)} fără TVA)${p.acum != null ? `, față de ${kw(p.acum / f.consum)} acum`.replace('acum', A.veche ? 'atunci' : 'acum') : ''}. Calculul este pentru ${A.consum} kWh${p.ab ? ` și include abonamentul de ${esc(lei(p.ab * p.luni))}` : ''}.</p>`
      + (p.parti ? bucati(p, A) : '')
      + `<p class="mut sm">${p.vechi ? 'Am înlocuit în prețul tău tarifele din 2026 cu cele din 2027. ' : p.mod === 'final' ? 'Am folosit prețul exact cum l-ai scris. Dacă e calculat cu tarifele din 2026, factura iese puțin mai mare. ' : 'La prețul tău am adăugat TG, tarifele noi din zona ta, taxele și TVA de 21%. '}${A.abonament && !p.ab ? 'Factura ta are și abonament. Dacă îl ai și în 2027, scrie-l mai jos. ' : ''}Sumele vechi neplătite nu sunt incluse.</p>${A.numeZona ? `<p class="mut sm"><b>Zona ta de rețea:</b> ${esc(A.numeZona)}. ${manual ? 'Am aflat-o din județul ales de tine.' : 'Am aflat-o din rețeaua sau tariful de distribuție de pe factură, nu din adresa ta.'}</p>` : ''}</div>`
    : `<p><b>Nu știm cât va costa energia ta în 2027.</b> Prețul îl stabilește furnizorul, nu statul. Îl găsești în contract sau în notificarea primită. Scrie-l aici și îți calculăm factura.</p>`)
    + `<form id="f27" novalidate><h3>${p ? 'Schimbă prețul' : 'Ce preț ai din 1 ianuarie 2027?'}</h3>${A.zona ? `<div class="alg" role="radiogroup" aria-label="Ce fel de preț ai?"><label><input type="radio" name="m27" value="final"${energie ? '' : ' checked'}><span>Preț final, cu TVA</span></label><label><input type="radio" name="m27" value="energie"${energie ? ' checked' : ''}><span>Doar energia, fără TVA</span></label></div>` : '<p class="mut sm">Scrie prețul final, cu TVA și cu toate taxele incluse.</p>'}`
    + `<div class="gr"><label>Prețul tău (lei/kWh)<input id="p27" inputmode="decimal" autocomplete="off" placeholder="de exemplu ${energie ? '0,70' : '1,40'}" value="${esc(m?.scris || '')}"></label><label>Abonament pe lună, cu TVA (lei) <span class="mut" style="font-weight:400">opțional</span><input id="a27" inputmode="decimal" autocomplete="off" aria-describedby="h27" value="${esc(m?.scrisAb || '')}"></label></div><div id="e27"${energie ? '' : ' hidden'}><label class="bifa"><input type="checkbox" id="t27"${m?.cuTG ? ' checked' : ''}><span>Prețul scris de mine include TG</span></label><p class="mut sm"><b>TG</b> este taxa pentru introducerea curentului în rețea, sub jumătate de ban pe kWh. Dacă oferta are două prețuri, scrie-l pe cel fără TG și nu bifa nimic. Noi adăugăm TG din 2027, adică 0,0042 lei/kWh. Bifează doar dacă ai numai prețul cu TG inclus.</p></div>`
    + `<div id="n27"${energie ? ' hidden' : ''}>${A.zona ? `<label class="bifa"><input type="checkbox" id="v27"${m?.vechi ? ' checked' : ''}><span>Prețul este calculat cu tarifele din 2026</span></label><p class="mut sm">Bifează dacă ai primit oferta sau notificarea înainte de 15 decembrie 2026, când au fost aprobate tarifele noi. Noi punem în locul lor tarifele din 2027. Mai exact este „Doar energia, fără TVA”, dacă oferta arată și prețul acela.</p>` : '<p class="mut sm">Dacă ai primit prețul înainte de 15 decembrie 2026, poate fi calculat cu tarifele vechi. Atunci factura iese puțin mai mare.</p>'}</div><p class="mut sm" id="h27"><b>Abonamentul</b> este o sumă fixă cerută de furnizor în fiecare lună, indiferent de consum. Nu toți o au. Dacă nu apare în contract, lasă gol.</p>`
    + `<div id="g27" role="alert" hidden></div><div class="rl" style="gap:12px;margin-top:18px"><button type="submit">Calculează</button>${p ? '<button type="button" class="alt" id="s27">Șterge prețul</button>' : ''}</div><p class="mut sm">Prețul rămâne doar pe pagina asta. Nu îl trimitem și nu îl salvăm.</p></form>`;
}
$('ef').addEventListener('change', e => { if (e.target.name !== 'm27') return; const en = e.target.value === 'energie'; $('p27').placeholder = `de exemplu ${en ? '0,70' : '1,40'}`; $('e27').hidden = !en; $('n27').hidden = en; });
$('ef').addEventListener('click', e => { if (e.target.id !== 's27') return; delete f.meu27; arata(); $('p27').focus({ preventScroll: true }); $('an27').scrollIntoView(); });
$('ef').addEventListener('submit', e => {
  e.preventDefault();
  const mod = $('ef').querySelector('[name=m27]:checked')?.value || 'final', scris = $('p27').value.trim(), scrisAb = $('a27').value.trim(), pret = numar(scris), ab = scrisAb ? numar(scrisAb) : 0;
  const nu = (t, c) => { $('g27').textContent = t; $('g27').hidden = false; document.querySelectorAll('#f27 [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); $(c).setAttribute('aria-invalid', 'true'); $(c).focus(); };
  if (!scris) return nu('Scrie prețul din contract sau din notificare.', 'p27');
  if (pret === undefined || !(pret > 0)) return nu('Scrie prețul doar cu cifre, de exemplu 1,40.', 'p27');
  if (pret > 10) return nu('Prețul pare prea mare. Scrie-l în lei pentru un kWh. Dacă îl ai în lei/MWh, împarte-l la 1.000.', 'p27');
  if (mod === 'final' && pret < 0.9) return nu(`Prețul pare prea mic pentru un preț final.${$('ef').querySelector('[name=m27]') ? ' Dacă este fără TVA și fără taxe, alege „Doar energia, fără TVA”.' : ' Trebuie să includă rețeaua, taxele și TVA.'}`, 'p27');
  if (mod === 'final' && pret > 5) return nu('Prețul pare prea mare. Verifică-l în contract sau în notificare.', 'p27');
  if (mod === 'energie' && (pret < 0.1 || pret > 1.7)) return nu(pret > 1.7 ? 'Prețul pare prea mare pentru energie fără TVA. Dacă include toate taxele, alege „Preț final, cu TVA”.' : 'Prețul pare prea mic. Verifică-l în contract sau în notificare.', 'p27');
  if (ab === undefined || ab < 0 || ab > 500) return nu('Verifică abonamentul. Scrie suma pe o lună, în lei.', 'a27');
  f.meu27 = { mod, pret, ab, scris, scrisAb, cuTG: mod === 'energie' && $('t27').checked, vechi: mod === 'final' && !!$('v27')?.checked }; arata();
  const z = $('rez27'); if (z) { z.focus({ preventScroll: true }); $('an27').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
});
const nr2 = n => n.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- copiere ----------
async function copiaza(b, t) { const v = b.dataset.t ||= b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copiat'; } catch { b.textContent = 'Nu s-a putut copia'; } setTimeout(() => { b.textContent = v; }, 2000); }
$('crez').onclick = e => copiaza(e.currentTarget, [`Factura de ${FEL(f)}: ${$('ctx').textContent}`, $('tip').hidden ? '' : `${$('tip').firstChild.textContent}. ${$('tip').lastChild.textContent}`, $('su').hidden ? '' : `${$('su').firstChild.textContent}. ${$('su').lastChild.textContent}`, `De plată: ${$('total').textContent}. ${$('fraza').textContent}`, '', ...r.R.map(a => `- ${explica(a)[0]}: ${lei(a.v)}`), r.tva != null ? `- TVA: ${lei(r.tva)}` : '', $('rez27') ? `\nÎn 2027, la prețul meu: ${$('rez27').querySelector('.mari').textContent}, la același consum.` : '', '', $('tver').textContent, ...r.C.filter(c => c.stare === 'verifica').map(c => `- ${c.titlu}: ${c.text}`)].join('\n'));
