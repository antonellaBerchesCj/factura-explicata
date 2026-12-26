// Facturi de apă și canalizare: citire și verificări. Reguli fixe, fără AI, fără rețea.
// Tarifele la apă diferă de la o localitate la alta, așa că nu le comparăm cu o listă.
import { randuri, numere, bani, date, interval, valoriLangaEticheta, cheie, fara, rot, zile } from './cititor.js';
import { lei, nr, zi } from './reguli.js';

export const EXPLICATII_APA = {
  apa: ['Apa consumată', 'Apa trecută prin contorul tău, plătită la metru cub.', 'apa'],
  canalizare: ['Canalizare', 'Preluarea și curățarea apei folosite. De obicei se calculează din consumul de apă.', 'canal'],
  meteorica: ['Apă de ploaie', 'Preluarea apei de ploaie în canalizare. Se calculează din suprafață, nu din contor.', 'canal'],
  serviciu: ['Serviciu sau abonament', 'O sumă fixă, pe care o plătești indiferent câtă apă consumi.', 'fix'],
  penalitate: ['Penalități', 'Cost pentru plata cu întârziere.', 'altele'],
  altceva: ['Alt cost', 'Un rând pe care nu l-am recunoscut. Întreabă furnizorul ce reprezintă.', 'altele'],
};
export const GRUPE_APA = { apa: 'Apă', canal: 'Canalizare', fix: 'Servicii fixe' };
const mc = n => n.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' lei/m³';
const REDUSA = d => (d >= '2025-08-01' ? 0.11 : 0.09);

const UM = /(?<![\p{L}\d])(mc|m3|m³|buc|bucata|luna|luni|zi|zile|serv|abon|ap)(?![\p{L}\d])/iu;
const eVolum = u => /^(mc|m3|m³)$/i.test(u || '');
function tipApa(k, u) {
  if (/penalit|dobanda|dobanzi|majorari/.test(k)) return 'penalitate';
  if (/meteoric|pluvial|apadeploaie/.test(k)) return 'meteorica';
  if (/canaliz|uzat|epurare/.test(k)) return 'canalizare';
  if (/abonament|servicii?|prestari|bransament|contor|mentenanta|citire/.test(k) && !eVolum(u)) return 'serviciu';
  if (/apa/.test(k)) return u && !eVolum(u) ? 'serviciu' : 'apa';
  return /servic|abonament/.test(k) ? 'serviciu' : 'altceva';
}

// Caută cantitate × preț = valoare, în ordinea coloanelor.
export function calcul(n, cota) {
  let b = null;
  for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) for (let l = j + 1; l < n.length; l++)
    for (const q of n[i]) for (const p of n[j]) for (const v of n[l]) {
      if (!q.n || !p.n || v.z < 2) continue;
      const er = Math.abs(q.n * p.n - v.n);
      if (er > Math.max(0.0101, Math.abs(q.n) * 0.5 * 10 ** -p.z + 0.0051)) continue;
      const c = n.slice(l + 1).map(x => x[0].n), t = c.find(x => (cota != null ? [cota] : [0.21, 0.19, 0.11, 0.09]).some(k => Math.abs(x - v.n * k) < 0.021));
      const s = (j === i + 1 && l === j + 1 ? 4 : 0) + (t != null ? 4 : 0) + (p.z >= 2 ? 2 : 0) + (i > 0 ? 1 : 0) - er * 5;
      if (!b || s > b.s) b = { s, q: q.n, p: p.n, v: rot(v.n), tva: t ?? (cota != null ? c.find(x => Math.abs(x) < Math.abs(v.n)) : undefined) };
    }
  return b;
}

export function citesteApa(pagini) {
  const L = randuri(pagini), f = { fel: 'apa', randuri: [] }, folosit = new Set();
  L.forEach((r, i) => {
    const k = r.k.replace(/^\d+/, '');
    if (/^(sub)?total/.test(k) || !/\p{L}{3}/u.test(r.t)) return;
    const pc = r.t.match(/(\d{1,2})(?:[.,]\d+)?\s*%/), u = (r.t.match(UM) || [])[1];
    if (!pc && !u) return;
    const cota = pc ? +pc[1] / 100 : undefined, m = calcul(numere(r.t), cota);
    if (!m) return;
    const c = r.cel.find(c => /\p{L}{3}/u.test(c.t)), tip = tipApa(cheie(c.t), u);
    folosit.add(i);
    f.randuri.push({ tip, nume: c.t.replace(/^\d{1,2}[.\s]\s*/, '').slice(0, 70), q: m.q, p: m.p, v: m.v, um: eVolum(u) ? 'm³' : (u || '').toLowerCase(), tva: m.tva,
      cota: cota ?? [0.21, 0.19, 0.11, 0.09].find(k => m.tva != null && Math.abs(m.tva - m.v * k) < 0.021), interval: interval(r.t), pagina: r.pagina });
  });
  const vol = t => rot(f.randuri.filter(r => r.tip === t && r.um === 'm³').reduce((s, r) => s + r.q, 0), 3);
  f.eApa = f.randuri.some(r => ['apa', 'canalizare', 'meteorica'].includes(r.tip));
  if (!f.eApa) return f;
  f.consum = vol('apa') || vol('canalizare') || undefined;
  const una = (re, ex, nu) => valoriLangaEticheta(L, re, ex, nu), sum = rot(f.randuri.reduce((s, r) => s + r.v, 0));

  // Totalurile pot sta departe de etichete. Căutăm trei sume pentru care fără TVA + TVA = total.
  const B = [...new Set(L.flatMap((r, i) => (folosit.has(i) ? [] : bani(r.t))))].filter(x => x > 0).slice(0, 80);
  let best = null;
  for (const a of B) for (const t of B) if (t < a * 0.25 && t > a * 0.03) for (const c of B) if (Math.abs(a + t - c) < 0.011) {
    const s = Math.abs(a - sum); if (!best || s < best.s) best = { s, a, t, c };
  }
  const tp = una(/totaldeplata|totalgeneral/, bani, /facturacurenta/)[0], sd = una(/sold(ul)?(anterior|restant|precedent|vechi)?(lei)?$|soldanterior|restante|facturineachitate/, bani)[0];
  if (best) { f.faraTva = best.a; f.tva = best.t; f.totalLuna = best.c; }
  else {
    f.faraTva = una(/totalfaratva|valoarefaratva|bazadeimpozitare/, bani, /pretunitar|cantitate/)[0];
    f.tva = una(/^(total|valoare)?tva/, bani, /faratva|cutva|cota/)[0];
    f.totalLuna = una(/totalfacturacurenta|valoarefacturacurenta|totalcutva/, bani)[0] ?? (sd ? undefined : tp);
  }
  f.sold = sd;
  f.totalPlata = tp ?? (f.totalLuna != null ? rot(f.totalLuna + (sd || 0)) : undefined);

  const unData = s => date(s).slice(0, 1), unInt = s => { const i = interval(s); return i ? [i] : []; };
  const per = una(/perioada(de)?(factur|consum|citire)?/, unInt)[0] || f.randuri.map(r => r.interval).find(Boolean);
  if (per) [f.deLa, f.panaLa] = per;
  f.scadenta = una(/scaden/, unData)[0];
  f.emisa = una(/data(de)?emiter|datafactur|dindata/, unData)[0] || una(/^data/, unData, /scaden|expedi|citir|nasteri/)[0];
  const n = una(/^numar|facturanr|nrfactur/, s => s.match(/(?<!\d)\d{3,14}(?!\d)/g) || [], /cumparator|regcom|contract|client/)[0];
  const se = una(/^seria/, s => (s.replace(/seria\s*:?/i, '').match(/\b[A-Z]{1,8}\b/) || []).slice(0, 1))[0];
  const sn = L.map(r => fara(r.t).match(/seri[ae]\s*:?\s*([a-z]{1,8})\s*,?\s*(?:nr|numar)\.?\s*:?\s*(\d{3,14})/)).find(Boolean);
  if (sn) f.numar = `${sn[1].toUpperCase()} ${sn[2]}`;
  else if (n) f.numar = [se, n].filter(Boolean).join(' ');
  for (const r of L.slice(0, 40)) { const c = r.cel.find(c => /\bS\.?\s?R\.?\s?L\b|\bS\.?\s?A\.(?!\p{L})|\bS\.?A\.?$|\bRAJA?\b/u.test(c.t) && !/banca/i.test(c.t)); if (c) { f.furnizor = c.t.replace(/^furnizor\s*:?\s*/i, '').slice(0, 60); break; } }

  // citirile apometrului
  const un = s => numere(s).map(a => a[0].n).filter(x => x >= 0);
  const a = una(/index(ul)?(vechi|anterior|initial)/, un)[0], b = una(/index(ul)?(nou|actual|curent|final)/, un)[0];
  if (a != null && b != null && b >= a) { f.indexVechi = a; f.indexNou = b; }
  if (L.some(r => /estimat|pausal/.test(r.k) && /consum|index|citire/.test(r.k) && r.t.length < 90)) f.citire = 'estimat';
  return f;
}

export function analizeazaApa(f) {
  const C = [], DA = 'ok', VER = 'verifica', NU = 'nu', R = f.randuri || [];
  const adauga = (id, stare, titlu, text, o = {}) => C.push({ id, stare, titlu, text, dif: 0, ...o });
  const S = (a, k) => rot(a.reduce((s, r) => s + k(r), 0));
  const total = S(R, r => r.v), cuCota = R.length > 0 && R.every(r => r.cota != null), tvaCalc = cuCota ? S(R, r => rot(r.v * r.cota)) : null;
  const faraTva = f.faraTva ?? total, tva = f.tva ?? tvaCalc, totalLuna = f.totalLuna ?? (tva != null ? rot(faraTva + tva) : null);
  const sold = f.sold || 0, totalPlata = f.totalPlata ?? (totalLuna != null ? rot(totalLuna + sold) : null);
  const nz = f.deLa && f.panaLa ? zile(f.deLa, f.panaLa) : null, d0 = f.panaLa || f.emisa || '2026-01-01', red = REDUSA(d0);
  const cuTva = r => r.v * (1 + (r.cota ?? red));

  if (f.faraTva != null) {
    const d = rot(total - f.faraTva);
    if (Math.abs(d) <= 0.011 * R.length + 0.01) adauga('suma', DA, 'Adunarea rândurilor', `Am înmulțit cantitatea cu prețul la fiecare rând și am adunat. Am obținut ${lei(total)}, la fel ca pe factură.`);
    else adauga('suma', VER, 'Adunarea rândurilor', `Rândurile pe care le-am citit fac ${lei(total)}. Pe factură, totalul fără TVA este ${lei(f.faraTva)}.`, { dif: Math.abs(d), normal: 'Cel mai des, un rând nu a putut fi citit din PDF.', faci: 'Compară tabelul de mai jos cu factura și vezi ce rând lipsește.' });
  } else adauga('suma', NU, 'Adunarea rândurilor', 'Nu am găsit totalul fără TVA, ca să îl comparăm cu rândurile.');

  if (tvaCalc != null && f.tva != null) {
    const d = rot(f.tva - tvaCalc);
    if (Math.abs(d) <= 0.011 * R.length + 0.01) adauga('tva', DA, 'Calculul TVA', `Am calculat TVA la fiecare rând. Suma este ${lei(f.tva)}, ca pe factură${Math.abs(d) > 0.001 ? ', cu o diferență de rotunjire' : ''}.`);
    else adauga('tva', VER, 'Calculul TVA', `Din rânduri rezultă ${lei(tvaCalc)}. Pe factură scrie ${lei(f.tva)}.`, { dif: Math.abs(d), normal: 'Un rând poate să nu fi fost citit din PDF.', faci: 'Întreabă furnizorul ce cotă s-a aplicat fiecărui rând.' });
  } else adauga('tva', NU, 'Calculul TVA', 'Nu am găsit cota de TVA la toate rândurile.');

  const sus = R.filter(r => r.cota > red + 0.001 && ['apa', 'canalizare', 'meteorica', 'serviciu'].includes(r.tip) && r.v > 0);
  if (sus.length) {
    const l = S(sus, r => r.v * (r.cota - red)), p = nr(red * 100), nume = sus.map(r => `„${r.nume}”`).join(', ');
    adauga('cota', VER, 'Cota de TVA', `La ${nume}, TVA este ${nr(sus[0].cota * 100)}%. Pentru alimentarea cu apă și canalizare, Codul fiscal prevede ${p}%. Cu ${p}%, ai plăti cu ${lei(l)} mai puțin.`, { dif: l, normal: 'Dacă furnizorul oferă un serviciu separat, care nu ține de alimentarea cu apă, cota de 21% poate fi cea corectă.', faci: 'Întreabă furnizorul de ce nu se aplică aceeași cotă ca la apă.' });
  }

  if (f.indexVechi != null && f.indexNou != null && f.consum) {
    const a = rot(f.indexNou - f.indexVechi, 3);
    if (Math.abs(a - f.consum) <= 1) adauga('index', DA, 'Consumul din contor', `${nr(f.indexNou, 3)} − ${nr(f.indexVechi, 3)} = ${nr(a, 3)} m³, la fel ca pe factură.`);
    else adauga('index', VER, 'Consumul din contor', `Între cele două citiri sunt ${nr(a, 3)} m³, dar pe factură sunt ${nr(f.consum, 3)} m³.`, { normal: 'Poate fi o corecție pentru luni trecute, un contor schimbat sau mai multe contoare.', faci: 'Cere furnizorului citirile folosite.' });
  } else adauga('index', VER, 'Citirile contorului lipsesc', `Pe factură apar ${f.consum ? nr(f.consum, 3) + ' m³' : 'costuri de apă'}, dar nu am găsit indexul vechi și cel nou. Fără ele nu poți ști dacă s-a facturat consumul tău real.`, { normal: 'Furnizorul poate comunica citirile separat, fără să le treacă pe factură.', faci: 'Cere cele două citiri și compară-le cu apometrul tău.' });
  if (f.citire === 'estimat') adauga('estimat', VER, 'Consumul pare estimat', 'Pe factură apare mențiunea de consum estimat sau pauşal.'.replace('ş', 'ș'), { normal: 'Diferența se corectează, de obicei, la următoarea citire.', faci: 'Transmite furnizorului indexul real.' });

  const ap = R.filter(r => r.tip === 'apa' && r.um === 'm³'), pA = ap.length ? ap.reduce((s, r) => s + r.q * r.p, 0) / S(ap, r => r.q) : null;
  const pF = totalLuna && f.consum ? totalLuna / f.consum : null;
  adauga('contract', NU, 'Prețul apei', `${pA ? `Apa costă ${mc(rot(pA, 4))}, fără TVA. ` : ''}Tarifele diferă de la o localitate la alta, așa că nu avem cu ce să îl comparăm. Compară-l tu cu prețul afișat de operator sau de primărie.`);

  const du = R.filter((r, i) => R.findIndex(y => y.tip === r.tip && y.nume === r.nume && y.q === r.q && y.v === r.v && String(y.interval) === String(r.interval)) !== i);
  if (du.length) du.forEach(r => adauga('dublu', VER, `„${r.nume}” apare de mai multe ori`, `Rândul de ${lei(r.v)} se repetă identic.`, { dif: cuTva(r), normal: 'Poate fi pentru două luni sau două contoare.', faci: 'Întreabă furnizorul de ce apare de două ori.' }));
  else if (R.length > 1) adauga('dublu', DA, 'Costuri repetate', 'Nu am găsit rânduri identice, facturate de două ori.');
  if (sold > 0) adauga('sold', VER, 'Sumă veche de plată', `Totalul include ${lei(sold)} din facturi mai vechi.`, { dif: sold, normal: 'Dacă ai plătit de curând, poate plata nu era înregistrată.', faci: 'Verifică plățile din aplicația băncii înainte să plătești din nou.' });
  if (totalLuna != null && f.totalPlata != null && Math.abs(f.totalPlata - totalLuna - sold) > 0.06) adauga('plata', VER, 'Totalul de plată', `Costul facturii și sumele găsite fac ${lei(rot(totalLuna + sold))}, dar totalul de plată este ${lei(f.totalPlata)}.`, { dif: Math.abs(f.totalPlata - totalLuna - sold), normal: 'De obicei este un sold sau o plată în avans pe care nu am citit-o.', faci: 'Caută pe factură „sold” sau „restanțe”.' });

  C.sort((p, q) => [VER, DA, NU].indexOf(p.stare) - [VER, DA, NU].indexOf(q.stare) || q.dif - p.dif);
  const G = {}; R.forEach(r => { const g = EXPLICATII_APA[r.tip][2]; G[g] = (G[g] || 0) + r.v; }); if (tva) G.tva = tva;
  const fix = R.filter(r => r.tip === 'serviciu').reduce((s, r) => s + cuTva(r), 0);
  return { C, R, G, estimat: false, total, faraTva, tva, cota: null, totalLuna, sold, totalPlata, zile: nz, pE: pA, pF, fix: rot(fix), peZi: null, leiZi: nz && totalLuna ? totalLuna / nz : null };
}
