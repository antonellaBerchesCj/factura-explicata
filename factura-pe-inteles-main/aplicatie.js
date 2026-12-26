import { citeste, variante } from './cititor.js';
import { analizeaza, compara, lei, nr, pret, zi, EXPLICATII, GRUPE } from './reguli.js';
import { ZONE, ACTUALIZAT } from './tarife.js';

const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CUL = { furnizor: 'var(--a)', retea: 'var(--b)', taxe: 'var(--c)', altele: 'var(--d)', tva: 'var(--e)' };
let f = null, r = null, fisier = null, exemplu = false, manual = false, veche = null, extra = {}, rand = 0;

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
  if (f.litere < 40) throw new Oprire('PDF-ul conține doar o imagine, fără text, deci nu îl putem citi. Descarcă factura originală din contul tău de client sau scrie cifrele manual.');
  if (f.gaz) throw new Oprire('Pare o factură de gaze. Momentan le explicăm doar pe cele de energie electrică.');
  if (!f.electric || !f.eFactura) throw new Oprire('Documentul nu pare o factură de energie electrică.');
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
  try { const n = citeste(await citestePdf(fisier)); if (al !== rand) return; verificaTip(n); porneste(n); }
  catch (er) { if (al === rand) { $('rez').hidden = true; $('intro').hidden = false; spune(er instanceof Oprire ? er.message : 'Factura nu a putut fi citită. Poți scrie cifrele manual.'); } if (!(er instanceof Oprire)) console.error(er.message); }
  finally { b.disabled = !fisier; b.textContent = 'Generează explicația'; }
};
$('exemplu').onclick = async () => { rand++; const { EXEMPLU } = await import('./exemplu.js'); spune(''); porneste(citeste(EXEMPLU), { exemplu: true }); };
$('manual').onclick = () => { rand++; spune(''); porneste({ randuri: [] }, { manual: true }); };
function porneste(n, o = {}) {
  f = n; exemplu = !!o.exemplu; manual = !!o.manual; veche = null; extra = {};
  for (const i of ['pretContract', 'anTrecut', 'contor']) $(i).value = '';
  $('felPret').value = 'energie';
  if (exemplu) $('pretContract').value = '0,60';
  $('comp').textContent = ''; campuri(); arata(); $('rez').hidden = false; $('intro').hidden = true;
  const t = manual ? $('datesec') : $('rez');
  t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  (manual ? $('c_consum') : $('rez')).focus({ preventScroll: true });
}
$('sterge').onclick = () => { rand++; f = r = fisier = veche = null; extra = {}; $('form').reset(); $('rez').hidden = true; $('intro').hidden = false; $('campuri').textContent = $('ver').textContent = $('ok').textContent = $('nu').textContent = $('tb').textContent = $('tf').textContent = $('comp').textContent = $('ctx').textContent = $('total').textContent = $('fraza').textContent = $('cifre').textContent = $('legenda').textContent = $('bara').textContent = ''; $('msg').value = ''; $('fisier2').value = '';
  $('nume').textContent = 'Alege factura PDF'; $('sub').textContent = 'sau trage fișierul aici'; $('genereaza').disabled = true; spune(''); scrollTo({ top: 0 }); $('fisier').focus(); };

// ---------- câmpuri ----------
const numar = (s, intreg) => { s = s.trim(); if (!s) return undefined; const v = variante(s.replace(/[^\d.,\-−]/g, '')); if (!v.length || !isFinite(v[0].n) || !/\d/.test(s)) return undefined; return (intreg ? v[0] : v.at(-1)).n; };
const CAMPURI = [['consum', 'Consum (kWh)', 'i'], ['deLa', 'Perioada, de la', 'd'], ['panaLa', 'Perioada, până la', 'd'], ['scadenta', 'Data scadentă', 'd'], ['indexVechi', 'Indexul vechi', 'i'], ['indexNou', 'Indexul nou', 'i'], ['faraTva', 'Total fără TVA (lei)', 'b'], ['tva', 'TVA (lei)', 'b'], ['totalLuna', 'Totalul lunii, cu TVA (lei)', 'b'], ['sold', 'Sold anterior (lei)', 'b'], ['totalPlata', 'Total de plată (lei)', 'b']];
function campuri() {
  const fr = !(f.randuri || []).length, ce = manual ? ['consum', 'deLa', 'panaLa', 'totalLuna', 'sold', 'totalPlata', 'indexVechi', 'indexNou'] : CAMPURI.map(c => c[0]);
  const val = (k, t) => f[k] == null ? '' : t === 'd' ? f[k] : t === 'b' ? f[k].toLocaleString('ro-RO', { minimumFractionDigits: 2 }) : nr(f[k], 3);
  $('tdate').textContent = manual ? 'Scrie cifrele de pe factură' : 'Cifrele citite din factură';
  $('ndate').textContent = manual ? 'Primele cinci ajung ca să îți arătăm calculul. Restul ajută la verificări.' : 'Compară-le cu factura. Dacă una nu se potrivește, corecteaz-o și refacem calculul.';
  $('campuri').innerHTML = (fr ? `<label>Prețul energiei, fără TVA (lei/kWh)<input id="c_pretEnergie" inputmode="decimal" placeholder="de exemplu 0,60"></label>` : '')
    + ce.map(k => CAMPURI.find(c => c[0] === k)).map(([k, l, t]) => `<label>${l}<input id="c_${k}" ${t === 'd' ? 'type="date"' : 'inputmode="decimal"'} value="${esc(val(k, t))}"${f[k] == null && !manual ? ' placeholder="nu am găsit"' : ''}></label>`).join('')
    + `<label>Zona de rețea<select id="c_zona"><option value="">Nu știu</option>${Object.entries(ZONE).map(([k, v]) => `<option value="${k}"${f.zona === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;
}
$('campuri').addEventListener('change', e => {
  const k = e.target.id.slice(2), t = (CAMPURI.find(c => c[0] === k) || [])[2];
  if (k === 'zona') f.zona = e.target.value || undefined;
  else if (k === 'pretEnergie') extra.pretEnergie = numar(e.target.value);
  else if (t === 'd') f[k] = e.target.value || undefined;
  else { f[k] = numar(e.target.value, t === 'i'); if (k === 'faraTva') f.bazaTva = f.faraTva; }
  arata();
});
for (const i of ['pretContract', 'felPret', 'anTrecut', 'contor']) $(i).addEventListener('input', () => arata());

// ---------- rezultat ----------
function arata() {
  if (!f) return;
  const x = { ...extra, pretContract: numar($('pretContract').value), felPret: $('felPret').value, anTrecut: numar($('anTrecut').value, true), contor: numar($('contor').value, true), zona: f.zona };
  r = analizeaza(f, x);
  const plin = r.totalLuna != null || r.R.length, ver = r.C.filter(c => c.stare === 'verifica'), ok = r.C.filter(c => c.stare === 'ok'), nu = r.C.filter(c => c.stare === 'nu');
  document.querySelectorAll('#rez > section').forEach(s => { if (s.id !== 'datesec') s.hidden = !plin && manual; });
  $('ctx').textContent = [exemplu && 'Exemplu cu o factură inventată', f.furnizor && !exemplu && f.furnizor, f.numar && `factura ${f.numar}`, f.deLa && f.panaLa && `${zi(f.deLa)} – ${zi(f.panaLa)}`].filter(Boolean).join(' · ');
  $('total').textContent = r.totalPlata != null ? lei(r.totalPlata) : 'Nu am găsit suma';
  const vechi = r.totalPlata != null && r.totalLuna != null ? Math.round((r.totalPlata - r.totalLuna) * 100) / 100 : 0;
  $('fraza').textContent = [
    r.totalPlata != null && r.totalPlata < 0 ? 'Suma este negativă: furnizorul îți datorează bani sau îi scade din facturile viitoare.' : '',
    r.totalLuna == null ? '' : vechi > 0.05 ? `Din ei, ${lei(r.totalLuna)} sunt pentru perioada aceasta, iar ${lei(vechi)} sunt sume mai vechi sau suplimentare.` : vechi < -0.05 ? `Perioada aceasta costă ${lei(r.totalLuna)}, din care s-au scăzut ${lei(-vechi)}.` : r.estimat && f.totalLuna == null ? 'Este o estimare din consum și din tarifele cunoscute de noi.' : 'Toată suma este pentru perioada aceasta. Nu ai sume vechi de plată.',
    f.scadenta ? `Termen de plată: ${zi(f.scadenta)}.` : ''].filter(Boolean).join(' ');
  $('cifre').innerHTML = [['Consum', f.consum && `${nr(f.consum, 1)} kWh`], ['Pe zi', r.peZi > 0 && `${nr(r.peZi, 1)} kWh`], ['Cost pe zi', r.leiZi > 0 && lei(r.leiZi)], ['Preț final, cu toate taxele', r.pF > 0 && `${nr(r.pF, 2)} lei/kWh`]].filter(a => a[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('');
  // bara
  const g = Object.entries(r.G).filter(([, v]) => v > 0), s = g.reduce((a, b) => a + b[1], 0);
  $('impartire').hidden = !g.length;
  const ord = Object.keys(GRUPE); g.sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0]));
  $('bara').innerHTML = g.map(([k, v]) => `<i style="width:${v / s * 100}%;background:${CUL[k]}"></i>`).join('');
  $('legenda').innerHTML = g.map(([k, v]) => `<div style="border-color:${CUL[k]}">${GRUPE[k]}<b>${esc(lei(v))}</b><span class="mut sm">${Math.round(v / s * 100)}% din total</span></div>`).join('');
  // verificări
  $('tver').textContent = ver.length ? (ver.length === 1 ? 'Un lucru merită verificat' : `${ver.length} lucruri merită verificate`) : ok.length ? 'Calculele pe care le-am putut verifica se potrivesc' : 'Avem prea puține cifre pentru verificări';
  const av = [f.prosumator && 'Factura pare de prosumator. Compensarea energiei livrate are reguli separate, pe care nu le verificăm.', f.locuri > 1 && `Factura conține ${f.locuri} locuri de consum. Rezultatul poate amesteca datele lor.`].filter(Boolean);
  $('ver').innerHTML = av.map(a => `<div class="ck"><h3>Atenție la acest tip de factură</h3><p>${esc(a)}</p></div>`).join('') + ver.map(c => `<article class="ck"><h3>${esc(c.titlu)}${c.dif > 0.05 ? `<span>circa ${esc(lei(c.dif))}</span>` : ''}</h3><p>${esc(c.text)}</p>${c.normal ? `<p><b>Poate fi normal.</b> ${esc(c.normal)}</p>` : ''}${c.faci ? `<p><b>Ce poți face.</b> ${esc(c.faci)}</p>` : ''}</article>`).join('');
  $('okb').hidden = !ok.length; $('nub').hidden = !nu.length;
  const li = c => `<li><b>${esc(c.titlu)}</b>${esc(c.text)}</li>`; $('ok').innerHTML = ok.map(li).join(''); $('nu').innerHTML = nu.map(li).join('');
  // tabel
  $('pasi').hidden = !r.R.length;
  $('notacalc').textContent = r.estimat ? 'Nu avem rândurile facturii, așa că le-am calculat din consum și din tarifele cunoscute de noi. Factura ta poate avea și alte costuri.' : 'Înmulțim consumul cu fiecare preț, adunăm, apoi adăugăm TVA.';
  const uni = a => a.tip === 'abonament' && a.q ? '' : ' kWh';
  $('tb').innerHTML = r.R.map(a => { const q = a.q == null ? '' : nr(a.q, 3) + uni(a), p = a.p == null ? '' : a.p.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
    return `<tr><td>${EXPLICATII[a.tip][0]}<small>${EXPLICATII[a.tip][1]}${a.nume && !a.est ? ` Pe factură: „${esc(a.nume)}”.` : ''}</small></td><td>${q}</td><td>${p}</td><td>${nr2(a.v)}</td>${q ? `<td class="calc">${q} × ${p} lei</td>` : ''}</tr>`; }).join('');
  const rd = (a, b) => `<tr><td>${a}</td><td></td><td></td><td>${nr2(b)}</td></tr>`;
  $('tf').innerHTML = r.R.length ? rd('Total fără TVA', r.total) + (r.tva != null ? rd(`TVA ${nr(r.cota * 100)}%`, r.tva) : '') + (r.totalLuna != null ? rd('Costul perioadei', r.totalLuna) : '') + (Math.abs(vechi) > 0.05 ? rd(vechi > 0 ? 'Sume vechi sau suplimentare' : 'Sume scăzute', vechi) : '') + (r.totalPlata != null ? rd('Total de plată', r.totalPlata) : '') : '';
  // mesaj
  const cer = ver.filter(c => c.cere); $('msgsec').hidden = !cer.length;
  $('msg').value = cer.length ? `Bună ziua,\n\nVă scriu despre factura ${f.numar || '[număr]'}${f.emisa ? ` din ${zi(f.emisa)}` : ''}${f.deLa && f.panaLa ? `, pentru perioada ${zi(f.deLa)} – ${zi(f.panaLa)}` : ''}. Am câteva neclarități și vă rog să mă ajutați:\n\n${cer.map((c, i) => `${i + 1}. ${c.cere}`).join('\n\n')}\n\nDacă este necesară o corecție, vă rog să îmi trimiteți noul calcul. Vă rog să îmi comunicați și numărul de înregistrare al solicitării.\n\nVă mulțumesc,\n[nume]\n[cod client]` : '';
  $('acttar').textContent = `Tarifele din aplicație au fost actualizate la ${ACTUALIZAT}. Unele provin din presă, deci pot conține diferențe față de ordinele ANRE.`;
  if (veche) arataComp();
}
const nr2 = n => n.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- comparație ----------
$('alege2').onclick = () => $('fisier2').click();
$('fisier2').onchange = async e => {
  const fi = e.target.files[0]; e.target.value = ''; if (!fi) return;
  const al = rand; veche = null; $('comp').textContent = 'Citim factura…';
  try { const n = citeste(await citestePdf(fi)); if (al !== rand) return; verificaTip(n); veche = n; arataComp(); } catch (er) { if (al === rand) $('comp').textContent = er instanceof Oprire ? er.message : 'Factura nu a putut fi citită.'; }
};
function arataComp() {
  const c = compara({ f: veche, r: analizeaza(veche) }, { f, r });
  if (!c) { $('comp').textContent = 'Nu am găsit consumul și totalul pe ambele facturi, deci nu le putem compara.'; return; }
  const semn = v => (v >= 0 ? 'cu ' + lei(v) + ' mai mult' : 'cu ' + lei(-v) + ' mai puțin');
  $('comp').innerHTML = [`<strong>Această factură costă ${esc(semn(c.dif))}</strong> decât cea pentru ${zi(veche.deLa)} – ${zi(veche.panaLa)}, fără sumele vechi.`,
    `Din cauza consumului (${nr(veche.consum)} → ${nr(f.consum)} kWh): ${esc(semn(c.consum))}.`, `Din cauza prețului final (${nr(c.p0, 2)} → ${nr(c.p1, 2)} lei/kWh): ${esc(semn(c.pret))}.`,
    c.suprapus ? 'Cele două perioade se suprapun. Merită să întrebi furnizorul dacă acele zile nu au fost facturate de două ori.' : ''].filter(Boolean).map(t => `<p class="nota">${t}</p>`).join('');
}

// ---------- copiere ----------
async function copiaza(b, t) { const v = b.dataset.t ||= b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copiat'; } catch { b.textContent = 'Nu s-a putut copia'; } setTimeout(() => { b.textContent = v; }, 2000); }
$('cmsg').onclick = e => copiaza(e.currentTarget, $('msg').value);
$('crez').onclick = e => copiaza(e.currentTarget, [`Factura de curent: ${$('ctx').textContent}`, `De plată: ${$('total').textContent}. ${$('fraza').textContent}`, '', ...r.R.map(a => `- ${EXPLICATII[a.tip][0]}: ${lei(a.v)}`), r.tva != null ? `- TVA: ${lei(r.tva)}` : '', '', $('tver').textContent, ...r.C.filter(c => c.stare === 'verifica').map(c => `- ${c.titlu}: ${c.text}`)].join('\n'));
