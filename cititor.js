// Citește o factură de electricitate dintr-un PDF cu text. Reguli fixe, fără AI, fără rețea.
// Ideea de bază: pe rândurile facturii, cantitate × preț = valoare. Căutăm cele trei numere care
// respectă egalitatea, așa că nu depindem de ordinea coloanelor unui anumit furnizor.

export const fara = s => s.normalize('NFD').replace(/[\u0300-\u036f\u02d8\u02db]/g, '').toLowerCase();
export const cheie = s => fara(s).replace(/[^a-z0-9]/g, '');
export const rot = (n, z = 2) => Math.sign(n) * Math.round(Math.abs(n) * 10 ** z + 1e-7) / 10 ** z;

// ---------- din fragmente de text în rânduri ----------
export function randuri(pagini) {
  const out = [];
  pagini.forEach((items, pagina) => {
    // unele programe scriu același text de două ori, suprapus, ca să pară îngroșat
    const vazut = new Set(), dublu = i => { const b = v => [Math.floor(v), Math.floor(v + 0.5)]; const ch = b(i.x).flatMap(x => b(i.y).map(y => `${i.s}|${x}|${y}`)), d = ch.some(c => vazut.has(c)); ch.forEach(c => vazut.add(c)); return d; };
    const its = items.filter(i => i.s.trim() && !i.rotit && !dublu(i)).sort((a, b) => b.y - a.y || a.x - b.x);
    const gr = [];
    for (const i of its) {
      const g = gr.length && gr.slice(-3).find(g => Math.abs(g.y - i.y) <= 0.4 * Math.min(g.h, i.h));
      if (g) g.it.push(i); else gr.push({ y: i.y, h: i.h || 8, it: [i] });
    }
    for (const g of gr) {
      g.it.sort((a, b) => a.x - b.x);
      const cel = [];
      for (const i of g.it) {
        const c = cel.at(-1), gol = c ? i.x - c.x2 : 99, h = i.h || 8;
        if (c && gol < 0.9 * h) { c.t += (gol > 0.12 * h && !c.t.endsWith(' ') ? ' ' : '') + i.s; c.x2 = i.x + i.w; }
        else cel.push({ t: i.s, x: i.x, x2: i.x + i.w });
      }
      cel.forEach(c => { c.t = c.t.replace(/\s+/g, ' ').trim(); });
      const c2 = cel.filter(c => c.t);
      if (c2.length) out.push(rand(c2, pagina));
    }
  });
  return out;
}
const rand = (cel, pagina) => { const t = cel.map(c => c.t).join('  '); return { cel, pagina, t, k: cheie(t) }; };

// Un nume lung stă pe două linii, iar cifrele rândului sunt scrise între ele („7. … 861 kWh …”). Le punem la loc.
export function uneste(L) {
  const scos = new Set(), doarNume = r => r && r.cel.length === 1 && /\p{L}{4}/u.test(r.t) && r.t.length < 60;
  const out = L.map((r, i) => {
    if (!/^\d{1,2}\.$/.test(r.cel[0].t) || r.cel.length < 2 || r.cel.some(c => /\p{L}{4}/u.test(c.t))) return r;
    const x = r.cel[0].x, lipit = j => L[j] && L[j].cel.length === 1 && L[j].pagina === r.pagina && L[j].t.length < 60 && !scos.has(j) && L[j].cel[0].x > x && L[j].cel[0].x < x + 60;
    if (!lipit(i - 1) || !doarNume(L[i - 1])) return r;
    const p = [i - 1]; if (lipit(i + 1) && L[i + 1].cel[0].x === L[i - 1].cel[0].x) p.push(i + 1);
    p.forEach(j => scos.add(j));
    return rand([r.cel[0], { ...L[i - 1].cel[0], t: p.map(j => L[j].t).join(' ') }, ...r.cel.slice(1)], r.pagina);
  });
  return out.filter((_, i) => !scos.has(i));
}

// ---------- numere și date ----------
const RE_DATA = /(?<!\d)(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d{2}|\d{2})(?!\d)/g;
export function date(s) {
  const out = [];
  for (const m of s.matchAll(RE_DATA)) {
    const z = +m[1], l = +m[2], a = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    if (z >= 1 && z <= 31 && l >= 1 && l <= 12 && a > 2015 && a < 2040)
      out.push(`${a}-${String(l).padStart(2, '0')}-${String(z).padStart(2, '0')}`);
  }
  return out;
}
export const interval = s => { const d = date(s); for (let i = 0; i + 1 < d.length; i++) if (d[i] <= d[i + 1] && zile(d[i], d[i + 1]) < 800) return [d[i], d[i + 1]]; return null; };
export const zile = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;

// Un text poate însemna două numere: „1.488” este 1488 sau 1,488. Le păstrăm pe ambele.
export function variante(tok) {
  let neg = false, s = tok.replace(/\s/g, '');
  if (/^[-−–]/.test(s) || /[-−]$/.test(s)) { neg = true; s = s.replace(/[-−–]/g, ''); }
  const p = s.lastIndexOf('.'), v = s.lastIndexOf(',');
  let r;
  if (p >= 0 && v >= 0) r = [v > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')];
  else if (v >= 0) r = (s.match(/,/g).length > 1) ? [s.replace(/,/g, '')] : [s.replace(',', '.')];
  else if (p >= 0) {
    if (s.match(/\./g).length > 1) r = [s.replace(/\./g, '')];
    else r = /^[1-9]\d{0,2}\.\d{3}$/.test(s) ? [s.replace('.', ''), s] : [s];
  } else r = [s];
  return r.map(x => ({ n: (neg ? -1 : 1) * +x, z: (x.split('.')[1] || '').length, tok: s })).filter(x => isFinite(x.n));
}
const curat = s => s.replace(/(?<![\d.,] ?)(\d{1,3}) (\d{3})(?= ?kWh)/gi, '$1$2').replace(RE_DATA, ' ').replace(/[(\[][^()\[\]]*=[^()\[\]]*[)\]]/g, ' ').replace(/\d+([.,]\d+)?\s*%/g, ' ').replace(/\d+[.,]\d+\s*kV\b/gi, ' ');
const RE_NUM = /(?<![\p{L}\d.,\/])(?:[-−]\s?)?\d[\d.,]*(?<=\d)-?(?![\p{L}\d\/])/gu;
export const numere = s => (curat(s).match(RE_NUM) || []).map(variante);
const RE_BANI = /(?<![\p{L}\d.,\/])[-−]?\s?\d[\d.,]*[.,]\d{2}-?(?![\d%\/])/gu;
export const bani = s => (curat(s).match(RE_BANI) || []).map(x => variante(x)[0].n);

// ---------- recunoașterea componentelor ----------
const TIPURI = [
  ['penalitati', /penalit|dobanda|dobanzi|majorarideintarz/],
  ['reactiva', /reactiv/],
  ['cogenerare', /cogenerare/],
  ['limitare', /^\d{0,2}(storno)?(aplicareoug|plafonare|reducereoug|compensareoug)/],
  ['cfd', /cfd|contracte?(lor)?(pentru|prin)?diferent/],
  ['certificate', /certificat\w{0,6}verz/],
  ['acciza', /acciz/],
  ['introducere', /introducere|injectie/],
  ['sistem', /servici\w*sistem|tarif\w{0,8}sistem/],
  ['distributie', /distributi|tarifenergie(inalta|medie|joasa)tensiune/],
  ['transport', /transport|extragere|extractie/],
  ['abonament', /abonament|taxafixa|componentafixa|costfix/],
  ['prosumator', /energielivrata|energieprodusa|compensarecantitativa/],
  ['reducere', /tichet|reducere|discount|bonus/],
  ['regularizare', /regulariz/],
  ['energie', /energie(electrica)?activa|energieestimataanterior|pret(ul)?(de)?energie|componenta(de)?(furnizare|achizitie)|energieelectrica|energieconsumata/],
];
const tipDin = k => (TIPURI.find(([, r]) => r.test(k)) || [])[0];
const eSubtotal = r => /^\d{0,2}(sub)?total/.test(r.k) || /subtotal|temeilegal|pretfinalfacturat/.test(r.k) || (/facturate?a?anterior/.test(r.k) && !bani(r.t).length)
  || /\d\s*=\s*\d+\s*\+/.test(r.t) || /activa\w{0,14}total(?!consumat)/.test(r.k) || /inclusivcompensare/.test(r.k);
const SIMPLE = ['penalitati', 'reducere', 'regularizare', 'abonament', 'reactiva'];

// Intervale largi de preț plauzibil (lei/kWh), doar ca să alegem între două potriviri posibile.
const PLAUZIBIL = { energie: [0.1, 3], distributie: [0.08, 0.7], transport: [0.01, 0.1], sistem: [0.003, 0.04], certificate: [0.03, 0.15], cogenerare: [0.004, 0.05], cfd: [0.00001, 0.01], acciza: [0.001, 0.02], introducere: [0.001, 0.01] };

function triplet(nums, tip, consum, mwh, vazute) {
  let best = null;
  nums.forEach((Q, i) => nums.forEach((P, j) => nums.forEach((V, l) => {
    if (i === j || j === l || i === l) return;
    for (const q of Q) for (const p of P) for (const v of V) {
      if (!q.n || !p.n || v.z > 2 || v.z < 1 || (q.n === 1 && tip !== 'abonament')) continue;
      for (const [sc, cq] of mwh ? [[1000, 1], [1000, 1000], [1, 1]] : [[1, 1]]) {
        const qk = q.n * cq, pk = p.n / sc, lim = tip === 'abonament' ? 100 : 5;
        const scurt = tip === 'energie' && p.z === 1 && v.z === 2; // „0,3 lei/kWh”
        if (Math.abs(pk) > lim || (tip !== 'abonament' && p.z < 2 && !scurt)) continue;
        const er = Math.abs(qk * pk - v.n), tol = Math.max(p.z >= 4 ? (Math.abs(qk) > 500 ? 0.0201 : 0.0151) : 0.0101, scurt ? 0 : Math.abs(qk) * 0.5 * 10 ** -p.z / sc + 0.0051);
        if (er > tol) continue;
        const pl = PLAUZIBIL[tip];
        let s = (consum && Math.abs(Math.abs(qk) - consum) < 0.5 ? 6 : 0) + (pl && Math.abs(pk) >= pl[0] && Math.abs(pk) <= pl[1] ? 5 : 0) + (vazute?.has(rot(qk, 3)) ? 3 : 0) + (i < j ? 2 : 0) + (j < l ? 2 : 0) + (p.z >= 4 ? 3 : 0) + (v.z === 2 ? 2 : 0) + (q.z === 0 ? 1 : 0) + (tip === 'abonament' && Number.isInteger(q.n) && !Number.isInteger(p.n) ? 4 : 0) - er * 5;
        if (nums.some((T, m) => m !== i && m !== j && m !== l && T.some(t => Math.abs(t.n - v.n * 0.21) < 0.012 || Math.abs(t.n - v.n * 0.19) < 0.012))) s += 1;
        if (!best || s > best.s) best = { s, q: rot(qk, 3), p: p.z === 2 && sc === 1 && er > 0.0101 ? rot(v.n / qk, 6) : +pk.toPrecision(10), v: v.n }; // prețul scris cu doar două zecimale îl refacem din valoare
      }
    }
  })));
  return best;
}

function componente(L, consum, vazute) {
  const out = [], slab = [], folosit = new Set();
  // subtotaluri numerotate: „5 Energie activă … [5=1+2+3+4]”, cu formula scrisă uneori pe linia următoare
  const nrR = r => +(r?.cel[0].t.match(/^(\d{1,2})(?=[.\s]|$)/) || [])[1];
  L.forEach((r, i) => { const m = r.t.match(/[[(]\s*(\d{1,2})\s*=\s*\d/); if (m) for (let j = i; j >= (nrR(r) ? i : Math.max(0, i - 3)); j--) if (nrR(L[j]) === +m[1] && L[j].pagina === r.pagina) { folosit.add(j); break; } });
  // perioada scrisă pe două linii, una sub alta
  const per = (r, i, t) => {
    const a = interval(t); if (a) return a;
    const c = r.cel.find(c => /^\d{2}\.\d{2}\.\d{4}$/.test(c.t)); if (!c) return null;
    for (let j = i + 1; j <= i + 2 && L[j]; j++) { const d = L[j].cel.find(e => Math.abs(e.x - c.x) < 3 && /^\d{2}\.\d{2}\.\d{4}$/.test(e.t)); if (d) return interval(`${c.t} - ${d.t}`); }
    return null;
  };
  const antetMwh = L.some(r => /lei\s*\/\s*mwh/i.test(r.t) && /cantitate|valoare/.test(r.k) && !/acciz/.test(r.k));
  L.forEach((r, i) => {
    if (folosit.has(i)) return;
    const pz = /^\d{0,2}total(dobanzi|penalit|majorari)/.test(r.k) && bani(r.t).at(-1);
    if (pz) { slab.push({ tip: 'penalitati', nume: eticheta(r), v: pz, simplu: true, pagina: r.pagina }); return; }
    if (eSubtotal(r)) return;
    const tip = tipDin(r.k);
    if (!tip) return;
    // kWh estimați pe o factură mai veche, scăzuți acum
    if (/estimat\w{0,2}anterior/.test(r.k)) {
      const n = numere(r.t).map(a => a[0]), q = n.find(x => x.n < 0 && x.z === 0), v = bani(r.t).find(x => x < 0 && x !== q?.n);
      if (q && v) { out.push({ tip, nume: eticheta(r), q: q.n, p: null, v, interval: interval(r.t), pagina: r.pagina, vechi: true }); folosit.add(i); return; }
    }
    // numele unui rând poate fi rupt pe două linii
    const vec = [[i]], liber = j => L[j] && L[j].pagina === r.pagina && !folosit.has(j) && !eSubtotal(L[j]);
    if (liber(i + 1) && !tipDin(L[i + 1].k)) vec.push([i, i + 1]);
    if (liber(i - 1) && !tipDin(L[i - 1].k)) vec.push([i - 1, i]);
    for (const g of vec) {
      const t = g.map(j => L[j].t).join('  '), n = numere(t);
      if (n.length < 3 || n.length > 14) continue;
      const m = triplet(n, tip, consum, antetMwh || /mwh/i.test(t), vazute);
      if (m) {
        g.forEach(j => folosit.add(j));
        out.push({ tip, nume: eticheta(r), q: m.q, p: m.p, v: m.v, interval: per(r, i, t), pagina: r.pagina });
        return;
      }
    }
    // prețul foarte mic apare rotunjit la 0,00: „284 kWh  0,00  0,72  0,14”
    { const n = numere(r.t).map(a => a[0]), j = n.findIndex((x, i) => i > 0 && x.n === 0 && x.z === 2), q = n[j - 1], v = n[j + 1], tv = n[j + 2];
      if (j > 0 && consum && q && v && tv && Math.abs(q.n - consum) < 0.5 && v.n && [0.21, 0.19].some(c => Math.abs(tv.n - v.n * c) < 0.012)) { out.push({ tip, nume: eticheta(r), q: q.n, p: rot(v.n / q.n, 6), v: v.n, interval: per(r, i, r.t), pagina: r.pagina }); folosit.add(i); return; } }
    // rândul arată ca unul de factură, dar înmulțirea nu dă valoarea scrisă
    const n = numere(r.t);
    if (consum && n.length >= 3 && /kwh/i.test(r.t)) {
      const iq = n.findIndex(a => a.some(x => Math.abs(x.n - consum) < 0.5));
      const ip = n.findIndex((a, j) => j > iq && a[0].z >= 3 && Math.abs(a[0].n) < 5);
      const iv = n.findIndex((a, j) => j > ip && a[0].z === 2);
      if (iq >= 0 && ip > 0 && iv > 0) { out.push({ tip, nume: eticheta(r), q: consum, p: n[ip][0].n, v: n[iv][0].n, interval: interval(r.t), pagina: r.pagina, ...(Math.abs(consum * n[ip][0].n - n[iv][0].n) > 0.03 ? { gresit: true } : {}) }); return; }
    }
    const b = bani(r.t);
    if (b.length && !/mwh|leiu?kwh/.test(r.k) && r.t.length < 160) slab.push({ tip, nume: eticheta(r), v: b[0], simplu: SIMPLE.includes(tip), pagina: r.pagina });
  });
  return { out, slab };
}
const eticheta = r => { const c = r.cel.find(c => /\p{L}{4}/u.test(c.t)) || r.cel[0]; return c.t.replace(RE_DATA, '').replace(/^\d{1,2}[.\s]\s*/, '').replace(/\s*(\d[\d.,]*\s*)(kWh.*)?$/i, '').trim().slice(0, 70) || r.t.slice(0, 50); };

// ---------- câmpuri cu etichetă ----------
export function valoriLangaEticheta(L, re, extrage, nu) {
  const out = [];
  L.forEach((r, i) => {
    if (!re.test(r.k) && !r.cel.some(c => re.test(cheie(c.t)))) return;
    let ic = r.cel.findIndex(c => re.test(cheie(c.t)) && !(nu && nu.test(cheie(c.t))));
    const intreg = ic < 0; if (intreg) { if (nu && nu.test(r.k)) return; ic = 0; }
    // același rând, după etichetă
    for (let c = ic; c < r.cel.length; c++) {
      if (c > ic && !intreg && /\p{L}{5}/u.test(r.cel[c].t) && !extrage(r.cel[c].t).length) break;
      const v = extrage(r.cel[c].t.replace(c === ic ? /^\s*\d{1,2}\.?\s+(?=\p{L}{4})/u : /^\s*\d{1,2}\.\s+(?=\p{L})/u, ''));
      if (v.length) { out.push(v[0]); return; }
    }
    // rândurile de dedesubt, aceeași coloană
    const e = r.cel[ic], mij = (e.x + e.x2) / 2;
    for (let j = i + 1; j <= i + 3 && L[j] && L[j].pagina === r.pagina; j++) {
      const c = L[j].cel.map(c => ({ v: extrage(c.t), d: Math.max(0, Math.max(c.x, e.x) - Math.min(c.x2, e.x2)), m: Math.abs((c.x + c.x2) / 2 - mij) }))
        .filter(c => c.v.length && c.d < 12).sort((a, b) => a.m - b.m)[0];
      if (c) { out.push(c.v[0]); return; }
    }
  });
  return out;
}

const FURNIZORI = [
  ['Hidroelectrica', /hidroelectrica/, 'hidroelectrica.ro'], ['PPC Energie', /ppcenergie|ppcenergy/, 'ppcenergy.ro'],
  ['Electrica Furnizare', /electricafurnizare|myelectrica/, 'electricafurnizare.ro'], ['E.ON Energie România', /eonenergieromania|eonromania/, 'eon.ro'],
  ['ENGIE România', /engieromania|myengie|engiero/, 'engie.ro'], ['Premier Energy', /premierenergy/, 'premierenergy.ro'],
  ['Nova Power & Gas', /novapower/, 'novapg.ro'], ['OMV Petrom', /omvpetrom/, 'omvpetrom.com'], ['Tinmar', /tinmar/, 'tinmar.ro'],
  ['Restart Energy', /restartenergy/, ''], ['Entrex', /entrex/, ''], ['CEZ Vânzare', /cezvanzare/, ''], ['Enel Energie', /enelenergie/, ''],
  ['Furnizor Exemplu', /furnizorexemplu/, ''],
];
const RETELE = [['delgaz', /delgazgrid/], ['deer', /distributieenergieelectricaromania|sdeetransilvania|sdeemuntenianord/], ['oltenia', /tarifdistributie[ijm]toltenia|distributieenergieoltenia|distributieoltenia/], ['rer', /reteleelectrice(romania|muntenia|banat|dobrogea)|edistributie(muntenia|banat|dobrogea)/]];

export function citeste(pagini) {
  const L = uneste(randuri(pagini)), tot = L.map(r => r.k).join('|');
  const f = { litere: tot.length };
  f.electric = /energieactiva|energieelectrica|certificat\w{0,6}verz/.test(tot);
  f.gaz = /gazenaturale/.test(tot) && !/energieactiva|certificat\w{0,6}verz/.test(tot);
  f.eFactura = /factura/.test(tot);
  f.strain = /premierenergymd|datepersonalemd/.test(tot); // factură din Republica Moldova
  f.locuri = new Set((L.map(r => r.t).join(' ').match(/\bRO\d{3}[A-Z]\d{9}\b|\bEMO\d{6,}\b/g) || [])).size;

  const fz = FURNIZORI.map(([n, r, w]) => ({ n, w, c: (tot.match(new RegExp(r.source, 'g')) || []).length })).sort((a, b) => b.c - a.c)[0];
  if (fz.c) { f.furnizor = fz.n; f.furnizorSite = fz.w; }
  if (/ppcenergie/.test(tot) && /enelenergie/.test(tot)) { f.furnizor = 'PPC Energie (fost Enel)'; f.furnizorSite = 'ppcenergy.ro'; }
  const rt = RETELE.filter(([, r]) => r.test(tot));
  if (rt.length === 1) f.zona = rt[0][0];
  else if (!rt.length && L.some(r => /\bRO00[125]E\d{6,}/.test(r.t))) f.zona = 'rer';
  else if (!rt.length && L.some(r => /\bEMO\d{6,}/.test(r.t))) f.zona = 'delgaz'; // codul locului de consum din Moldova

  const una = (re, ex, nu) => valoriLangaEticheta(L, re, ex, nu);
  const kwh = s => { const n = numere(s.replace(/lei\s*\/\s*kwh.*/i, '')); return n.filter(a => a[0].n >= 0 && (a[0].z === 0 || a.length > 1 || a[0].n > 5)).map(a => a[0].n); };
  const N_LA = /similar|precedent|anterior|mediu|medie|estimat[ai]pentru|intransmit/;
  const cons = una(/consum(ul)?(total)?(de)?energieactiva|consum(ul)?(total)?facturat|totalconsum|cantitatedefacturat|consumtotal/, kwh, N_LA);
  let consum = cons.find(x => x > 0);
  f.consumAnTrecut = una(/perioadasimilara|(aceeasi|aceiasi)perioada|anuluiprecedent|anulprecedent|anultrecut/, kwh)[0];

  let { out: R, slab } = componente(L, consum);
  const de = {}; R.forEach(r => { de[r.q] = (de[r.q] || 0) + 1; });
  const vaz = new Set(Object.keys(de).filter(q => de[q] > 1).map(Number));
  ({ out: R, slab } = componente(L, consum, vaz));
  const en = R.filter(r => r.tip === 'energie' && r.q > 0);
  const frecv = {}; R.forEach(r => { frecv[r.q] = (frecv[r.q] || 0) + 1; });
  const mod = +Object.keys(frecv).sort((a, b) => frecv[b] - frecv[a])[0] || undefined;
  if (!consum || (!R.some(r => Math.abs(r.q - consum) < 0.5) && mod > 1)) {
    const s = new Set(en.map(r => r.q + '|' + (r.interval || '')));
    const noi = [...s].reduce((a, x) => a + +x.split('|')[0], 0) || mod;
    if (noi && noi !== consum) { consum = noi; ({ out: R, slab } = componente(L, consum, vaz)); }
  }
  f.consum = consum;

  // totaluri
  const fTva = una(/valoarefactur(at)?afaratva|totalfaratva|valoaretotalafaratva|valoarefaratva(conform)?/, bani, /pretunitar|cantitate/);
  const bz = una(/bazadeimpozitare|bazaimpozabila/, bani);
  const tv = una(/^\d{0,2}(valoare|total|din)?tva(\d\d|lei|$|\D)/, bani, /faratva|cutva|bazade/).concat(una(/valoaretva|totaltva/, bani, /faratva|cutva|cantitate|bazade/));
  const tl = una(/valoare(a)?factur(a|ii)curent|totalfacturacurenta|totaldeplatafacturacurenta|totalfacturacutva|facturacurentainvaloarede|^facturacurentacutva/, bani, /loc(ul)?(de)?consum|curentaloc/);
  const sd = una(/soldladata|soldcontcontract|sold(ul)?(anterior|restant|precedent|vechi)|facturirestante|facturineachitate|sumerestante/, bani, /nuaveti|facturicurente|soldtotal/);
  const tp = una(/totaldeplata/, bani, /facturacurenta|curentaloc|codde/);
  f.faraTva = fTva[0] ?? bz[0]; f.bazaTva = bz[0] ?? fTva[0];
  f.tva = tv.find(x => f.bazaTva && [0.21, 0.19].some(c => Math.abs(x - f.bazaTva * c) < 0.06)) ?? tv[0];
  // rândul „Total”: valoare fără TVA, apoi TVA
  const rT = L.map(r => (/^total[-\d]/.test(r.k) ? bani(r.t) : [])).find(b => b.length >= 2 && b[0] && [0.21, 0.19].some(c => Math.abs(b[1] - b[0] * c) < 0.08));
  if (rT && f.faraTva == null) { f.faraTva = f.bazaTva = rT[0]; f.tva = rT[1]; }
  const as = f.faraTva != null && f.tva != null ? f.faraTva + f.tva : null;
  f.totalLuna = tl.find(x => as != null && Math.abs(x - as) < 0.06) ?? (as != null && tp.some(x => Math.abs(x - as - (sd[0] || 0)) < 0.06) ? rot(tp.find(x => Math.abs(x - as - (sd[0] || 0)) < 0.06) - (sd[0] || 0)) : tl[0]);
  f.sold = sd[0];
  f.totalPlata = tp.find(x => f.totalLuna != null && Math.abs(x - f.totalLuna - (f.sold || 0)) < 0.06) ?? tp[0];
  if (f.totalLuna == null && as != null) f.totalLuna = rot(as);
  if (f.totalLuna == null && f.totalPlata != null && !f.sold) f.totalLuna = f.totalPlata;
  if (f.faraTva == null && f.totalLuna != null && f.tva != null) f.faraTva = f.bazaTva = rot(f.totalLuna - f.tva);
  const ct = L.map(r => (/tva/.test(r.k) && r.t.match(/(\d{1,2})(?:[.,]0+)?\s*%/)) || 0).find(m => m && [5, 9, 11, 19, 21].includes(+m[1]));
  if (ct) f.cota = +ct[1] / 100;

  // rânduri: scoatem subtotalurile ascunse și alegem varianta care se potrivește cu totalul
  const sum = a => rot(a.reduce((s, r) => s + r.v, 0));
  const fs = []; for (const r of R) { if (fs.length >= 2 && Math.abs(sum(fs) - r.v) < 0.02) continue; fs.push(r); }
  R = fs;
  const id = r => [r.tip, r.q, rot(r.p, 6), r.v, r.interval || ''].join();
  const unic = R.filter((r, i) => R.findIndex(x => id(x) === id(r)) === i);
  const ok = a => f.faraTva != null && Math.abs(sum(a) - f.faraTva) <= 0.011 * a.length + 0.03;
  if (unic.length < R.length) {
    const altaPag = R.every((r, i) => { const j = R.findIndex(x => id(x) === id(r)); return j === i || R[j].pagina !== r.pagina; });
    f.repetate = unic.filter(r => R.filter(x => id(x) === id(r)).length > 1).map(r => ({ ...r }));
    if (ok(unic) || (!ok(R) && altaPag)) { R = unic; f.repetate = []; }
  }
  const lipsa = slab.filter(s => !R.some(r => r.tip === s.tip)).filter((s, i, a) => a.findIndex(x => x.tip === s.tip) === i).slice(0, 8);
  if (lipsa.length && f.faraTva != null && !ok(R)) {
    let b = null;
    for (let m = 1; m < 1 << lipsa.length; m++) { const c = R.concat(lipsa.filter((_, i) => m >> i & 1)); if (ok(c) && (!b || c.length < b.length)) b = c; }
    if (b) R = b;
  }
  f.randuri = R.map(r => (r.tip === 'penalitati' && f.bazaTva != null && f.faraTva - f.bazaTva > 0.004 && Math.abs(f.faraTva - f.bazaTva - r.v) < 0.02 ? { ...r, cota: 0 } : r.q == null && f.consum && !SIMPLE.includes(r.tip) ? { ...r, q: f.consum, p: r.v / f.consum, dedus: true } : r));
  // sumele estimate anterior: un singur rând, scăzut din costul consumului
  // dacă aceiași kWh apar cu plus și cu minus pe aceeași factură, rămân rânduri obișnuite: împreună dau consumul facturat
  const eAct = f.randuri.filter(r => r.tip === 'energie' && r.q);
  if (f.consum && eAct.some(r => r.vechi) && Math.abs(eAct.reduce((s, r) => s + r.q, 0) - f.consum) < 1) f.randuri = f.randuri.map(r => { if (!r.vechi) return r; const { vechi, ...x } = r; return { ...x, p: rot(r.v / r.q, 6) }; });
  const ve = f.randuri.filter(r => r.vechi);
  if (ve.length) {
    const iv = ve.map(r => r.interval).filter(Boolean);
    f.randuri = f.randuri.filter(r => !r.vechi).concat({ tip: 'estimat', nume: 'Sume estimate anterior', q: null, p: null, v: rot(ve.reduce((s, r) => s + r.v, 0)), nr: ve.length, kwh: Math.max(...ve.map(r => -r.q)), interval: iv.length ? [iv.map(i => i[0]).sort()[0], iv.map(i => i[1]).sort().at(-1)] : null, pagina: ve[0].pagina });
  }
  // Regularizare: aceiași kWh, facturați din nou la prețul final și scăzuți la prețul provizoriu. O strângem într-un singur rând.
  const kn = r => cheie(r.nume), ESTE = /regulariz|certificateverzifinale/, deReg = new Set(R.filter(r => r.q > 0 && ESTE.test(kn(r))).map(r => r.tip));
  if (deReg.size) {
    const face = r => deReg.has(r.tip) && r.q != null && (ESTE.test(kn(r)) || (r.q < 0 && /anterior|preliminar/.test(kn(r))));
    f.regularizari = [...deReg].map(tip => {
      const a = f.randuri.filter(r => r.tip === tip && face(r)), nou = a.filter(r => r.q > 0), vechi = a.filter(r => r.q < 0), t = (x, k) => rot(x.reduce((s, r) => s + k(r), 0), 6);
      const iv = a.map(r => r.interval).filter(Boolean), qn = t(nou, r => r.q), qv = -t(vechi, r => r.q);
      return { tip: 'regularizare', ce: tip, nume: nou[0].nume, v: rot(t(a, r => r.v)), nr: a.length, qNou: qn, qVechi: qv, pNou: t(nou, r => r.q * r.p) / qn, pVechi: qv ? -t(vechi, r => r.q * r.p) / qv : null,
        interval: iv.length ? [iv.map(i => i[0]).sort()[0], iv.map(i => i[1]).sort().at(-1)] : null, pagina: a[0].pagina };
    });
    f.randuri = f.randuri.filter(r => !face(r)).concat(f.regularizari);
    if (!f.randuri.some(r => r.q > 0)) { f.doarRegularizare = true; f.consum = 0; }
  }
  // mai multe cote de TVA pe aceeași factură
  const pe = re => L.map(r => { const m = r.k.match(re), b = bani(r.t); return m && b.length ? [+m[1] / 100, b.at(-1)] : null; }).filter(Boolean);
  const bzc = pe(/bazadeimpozitaretva(\d\d)/), tvc = pe(/(?:^|lei\d*)tva(\d\d)lei/), cote = bzc.map(([c, baza]) => ({ c, baza, tva: tvc.find(x => x[0] === c)?.[1] })).filter((x, i, a) => x.tva != null && a.findIndex(y => y.c === x.c) === i);
  if (cote.length > 1) { f.cote = cote; f.tva = rot(cote.reduce((s, x) => s + x.tva, 0)); f.bazaTva = rot(cote.reduce((s, x) => s + x.baza, 0)); }
  const pen = slab.find(s => s.tip === 'penalitati'); if (pen && !R.includes(pen)) f.penalitati = pen.v;
  const red = slab.find(s => s.tip === 'reducere'); if (red && !R.includes(red)) f.reducere = -Math.abs(red.v);
  f.prosumator = R.some(r => r.tip === 'prosumator') || slab.some(r => r.tip === 'prosumator');

  // perioada și datele
  const unData = s => date(s).slice(0, 1), unInt = s => { const i = interval(s); return i ? [i] : []; };
  const inR = R.map(r => r.interval).filter(Boolean);
  let per = una(/perioada(de)?factur|perioadafacturata|perioada(de)?consum|perioadafacturii/, unInt, /comunicare|transmitere|citire/)[0];
  if (!per) { const l = L.find(r => /perioada(de)?factur|perioadafacturata/.test(r.k) && interval(r.t)); if (l) per = interval(l.t); }
  if (!per) per = L.filter(r => /^perioada\d{14,}/.test(r.k)).map(r => interval(r.t)).filter(Boolean).sort((a, b) => zile(...b) - zile(...a))[0];
  if (!per && inR.length) per = [inR.map(x => x[0]).sort()[0], inR.map(x => x[1]).sort().at(-1)];
  if (per) [f.deLa, f.panaLa] = per;
  f.scadenta = una(/scaden/, unData, /dela(data)?scaden|dupa(data)?scaden/)[0];
  f.emisa = una(/data(de)?emiter|emisaladata|datafactur/, unData, /numar\w*data/)[0] || L.map(r => (/factura(fiscala)?seri|nr\w*dindata/.test(r.k) ? date(r.t)[0] : 0)).find(Boolean);
  f.expira = una(/incetar\w*contract|contract\w*(valabil|expir)|valabilitate(a)?(contract|oferta|pret)|expirar\w*(contract|ofert|pret)/, s => date(s).slice(-1), /datacontract/)[0];
  const nr = L.map(r => fara(r.t).match(/seri[ae]\s*[:.]?\s*([a-z0-9]{1,8}|[a-z]{2,4} [a-z]{2,4})\s*,?\s*(?:nr|numar)\.?\s*[:.]?\s*(\d{4,14})/)).find(Boolean);
  if (nr) f.numar = `${nr[1].toUpperCase()} ${nr[2]}`;
  else { const m = L.map(r => fara(r.t).match(/(?:numar factura|factura nr\.?|serie \/ nr\.?)\s*:?\s*([a-z]{0,5}\/?\s?\d{4,14})/)).find(Boolean); if (m) f.numar = m[1].toUpperCase(); }

  // „Energie activă facturată anterior  -796 kWh”: contorul arată mai mult decât se plătește acum
  const fa = L.find(r => /energieactiva\w{0,3}facturata?anterior/.test(r.k)), qa = fa && numere(fa.t).map(a => a[0]).find(x => x.n < 0); if (qa) f.facturatAnterior = -qa.n;

  // indexurile de pe contor
  const citire = s => /estimat|conventie/.test(s) ? 'estimat' : /autocit|transmis/.test(s) ? 'autocitit' : /citit|citire/.test(s) ? 'citit' : undefined;
  if (f.consum) for (let i = 0; i < L.length && f.indexNou == null; i++) for (const g of [[i], [i, i + 1], [i, i + 1, i + 2]]) {
    if (!L[g.at(-1)] || /leikwh|leimwh|leium/.test(L[i].k)) break;
    const t = g.map(j => L[j].cel.map(c => (/^\d{1,3}( \d{3})+(,\d+)?$/.test(c.t) ? c.t.replace(/ /g, '') : c.t)).join('  ')).join('  '), k = cheie(t);
    if (!/index|estimat|citit|contor|energieactiva|conventie/.test(k)) continue;
    const n = numere(t).map(a => a[0]).filter(x => x.n >= 0 && (x.z <= 3)), c = n.map(x => x.n);
    if (c.length > 20) continue;
    let g2 = null;
    for (const a of c) for (const b of c) if (b > a && a >= 0 && b >= f.consum) for (const kt of [1, ...c.filter(x => x > 1 && x <= 400)])
      if (Math.abs((b - a) * kt - f.consum) < 0.6 && c.filter(x => x === a || x === b).length >= 2 && !g2 && (a > 0 || /index/.test(k))) g2 = [a, b, kt];
    if (g2 && !(g2[0] === 1 || g2[0] < 32 && g2[1] === f.consum)) {
      [f.indexVechi, f.indexNou, f.constanta] = g2;
      f.citire = citire(cheie(L.slice(g[0], g.at(-1) + 2).map(r => r.t).join(' ')).replace(/transmitereindex\w*|interval\w*/g, ''));
      break;
    }
  }
  // tabelul PPC/Enel: indexul are „/” după el, iar felul citirii este dedesubt
  if (f.indexNou == null && f.consum) {
    const c = L.flatMap((r, i) => r.cel.filter(c => /^\d[\d.]*(,\d+)?\/$/.test(c.t)).map(c => ({ x: c.x, i, n: variante(c.t.slice(0, -1))[0].n })));
    if (c.length >= 2) {
      const m = (Math.min(...c.map(a => a.x)) + Math.max(...c.map(a => a.x))) / 2, a = Math.min(...c.filter(y => y.x < m).map(y => y.n)), b = Math.max(...c.filter(y => y.x >= m).map(y => y.n));
      if (Math.abs(b - a - f.consum) < 1) {
        f.indexVechi = a; f.indexNou = b; f.constanta = 1;
        const ix = c.map(y => y.i), k = L.slice(Math.min(...ix), Math.max(...ix) + 4).map(r => r.k).join(' ');
        f.citire = /estimat/.test(k) ? (c.length > 2 && /citit/.test(k) ? 'partial' : 'estimat') : citire(k);
      }
    }
  }
  // tabelul Electrica: fiecare rând este rupt pe mai multe linii, cu indexul deasupra felului citirii
  if (f.indexNou == null && f.consum) {
    const h = L.findIndex(r => r.cel.some(c => /^index vechi\b/i.test(c.t)) && r.cel.some(c => /^index nou\b/i.test(c.t)));
    if (h >= 0) {
      const xv = L[h].cel.find(c => /^index vechi/i.test(c.t)).x, xn = L[h].cel.find(c => /^index nou/i.test(c.t)).x, lat = xn - xv;
      const sf = L.findIndex((r, i) => i > h && (r.pagina !== L[h].pagina || /denumireelemente|pretunitar/.test(r.k))), T = L.slice(h + 1, sf < 0 ? h + 40 : sf).flatMap(r => r.cel);
      const col = x => T.filter(c => c.x >= x - lat * 0.1 && c.x < x + lat * 0.75), nrs = C => C.filter(c => /^\d{1,3}(\.\d{3})+$|^\d{2,}$/.test(c.t)).map(c => +c.t.replace(/\./g, ''));
      const V = nrs(col(xv)), N = nrs(col(xn)), a = Math.min(...V), b = Math.max(...N);
      if (V.length && V.length === N.length && Math.abs(b - a - f.consum) < 1) {
        f.indexVechi = a; f.indexNou = b; f.constanta = 1;
        const fel = col(xn).map(c => citire(c.k || cheie(c.t))).filter(Boolean);
        f.citire = fel.at(-1) === 'estimat' && fel.some(x => x !== 'estimat') ? 'partial' : fel.at(-1);
      }
    }
  }
  if (f.indexNou == null) {
    const it = s => numere(s).map(a => a[0].n).filter(x => x >= 0);
    const a = una(/index(ul)?(vechi|anterior|initial)/, it)[0], b = una(/index(ul)?(nou|actual|curent|final)/, it, /transmi/)[0];
    if (a != null && b != null && b >= a) { f.indexVechi = a; f.indexNou = b; f.constanta = 1; f.indexNesigur = true; }
  }
  if (!f.citire && L.some((r, i) => /\(estimat\)/i.test(r.t) && /index|serie|kwh|contor/.test(L.slice(Math.max(0, i - 4), i + 1).map(x => x.k).join('')))) f.citire = 'estimat';
  if (!f.citire) f.citire = una(/modstabilire(index)?|tipcitire|tipindex|tipfactura/, s => { const c = citire(cheie(s).replace(/modstabilire|tipcitire/, '')); return c ? [c] : []; })[0];
  return f;
}
