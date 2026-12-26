// Facturi de gaze naturale: citire și verificări. Reguli fixe, fără AI, fără rețea.
import { randuri, numere, bani, date, interval, valoriLangaEticheta, cheie, fara, rot, zile } from './cititor.js';
import { calcul } from './apa.js';
import { lei, nr, pret, zi } from './reguli.js';

// OUG 12/2026: casnicii plătesc valoarea mai mică dintre prețul din contract și prețul calculat după o formulă.
const LIMITARE = ['2026-04-01', '2027-03-31'];
export const EXPLICATII_GAZ = {
  gaz: ['Gazul consumat', 'Consumul tău, transformat din metri cubi în kWh și înmulțit cu prețul.', 'gaz'],
  distributie: ['Distribuție', 'Aducerea gazului prin rețeaua locală până la tine. Prețul e fixat de ANRE.', 'retea'],
  transport: ['Transport', 'Drumul gazului prin conductele mari până în zona ta.', 'retea'],
  inmagazinare: ['Înmagazinare', 'Păstrarea gazului în depozite, pentru iarnă.', 'retea'],
  limitare: ['Reducere prin lege', 'Plătești prețul mai mic dintre cel din contract și cel calculat după regula din OUG 12/2026.', 'gaz'],
  acciza: ['Acciză', 'O taxă către stat pentru gazul consumat.', 'altele'],
  abonament: ['Abonament', 'O sumă fixă, pe care o plătești indiferent cât consumi.', 'fix'],
  serviciu: ['Serviciu suplimentar', 'Nu este gaz. Este un serviciu separat, cu preț fix.', 'fix'],
  altceva: ['Alt cost', 'Un rând pe care nu l-am recunoscut. Întreabă furnizorul ce reprezintă.', 'altele'],
};
const tipGaz = (k, kwh) =>
  /oug|ordonanta|plafon|compensa/.test(k) ? 'limitare' : /distributi/.test(k) ? 'distributie' : /transport|capacitate/.test(k) ? 'transport' : /inmagazin/.test(k) ? 'inmagazinare'
  : /acciz/.test(k) ? 'acciza' : /abonament|taxafixa/.test(k) ? 'abonament' : kwh ? (/gaz|furnizare|energie|consum/.test(k) ? 'gaz' : 'altceva') : /reducere|discount|dobanda|penalit/.test(k) ? 'altceva' : 'serviciu';

export function citesteGaz(pagini, baza = {}) {
  const L = randuri(pagini), f = { fel: 'gaz', randuri: [], compozitie: [], finale: [], furnizor: baza.furnizor };
  for (const [ir, r] of L.entries()) {
    const k = r.k.replace(/^\d+/, '');
    const fin = r.t.match(/pre[tțţ]\s+final\s+facturat.*?(\d[.,]\d{4,6})\s*lei\s*\/\s*kwh/i);
    if (fin && /tvainclus/.test(k)) { f.finale.push({ interval: interval(r.t), p: numere(fin[1])[0][0].n }); continue; }
    if (/^(sub)?total/.test(k) || !/\p{L}{3}/u.test(r.t)) continue;
    const u = (r.t.match(/(?<![\p{L}\d\/])(kwh|mwh|buc|luna|luni|zi|zile|serv)(?![\p{L}\d\/])/iu) || [])[1]; if (!u) continue;
    const c = r.cel.find(c => /\p{L}{3}/u.test(c.t) && !/^(kwh|mwh|luna|luni|zile|serv)$/i.test(c.t)) || L[ir - 1]?.cel.at(-1) || r.cel[0], kwh = /wh/i.test(u), n = numere(r.t), m = calcul(n), tip = tipGaz(cheie(c.t), kwh);
    if (m) f.randuri.push({ tip, nume: c.t.slice(0, 70), q: m.q, p: kwh && m.z === 2 && Math.abs(m.q * m.p - m.v) > 0.0101 ? rot(m.v / m.q, 6) : m.p, z: m.z, v: m.v, tva: m.tva, um: kwh ? 'kWh' : u.toLowerCase(), interval: interval(r.t), pagina: r.pagina,
      cota: [0.21, 0.19].find(x => m.tva != null && Math.abs(m.tva - m.v * x) < 0.021) });
    else if (kwh && n.length === 2 && n[1][0].z >= 4 && Math.abs(n[1][0].n) < 2 && tip !== 'limitare') f.compozitie.push({ tip: /furnizare/.test(k) ? 'total' : tip, nume: c.t.slice(0, 50), p: n[1][0].n, interval: interval(r.t) });
  }
  // prețul foarte mic, scris rotunjit la 0,00, și același tabel repetat pe altă pagină: păstrăm varianta cu mai multe zecimale
  const B = L.filter(r => /bazadeimpozitare|totalfaratva/.test(r.k)).flatMap(r => bani(r.t)), suma = a => a.reduce((s, r) => s + r.v, 0), seP = a => B.some(b => Math.abs(suma(a) - b) <= 0.011 * a.length);
  if (B.length && !seP(f.randuri)) {
    const u = f.randuri.filter((r, i) => !f.randuri.some((y, j) => j !== i && y.pagina !== r.pagina && Math.abs(y.q - r.q) < 0.001 && y.v === r.v && (y.z > r.z || (y.z === r.z && j < i))));
    if (seP(u)) f.randuri = u;
  }
  const G = f.randuri.filter(r => r.tip === 'gaz' && r.q > 0);
  const D = f.randuri.filter(r => r.tip === 'distributie' && r.q > 0), kw = G.length ? G : D;
  f.eGaz = kw.length > 0; if (!f.eGaz) return f;
  f.consum = rot(kw.reduce((s, r) => s + r.q, 0), 3);

  const una = (re, ex, nu) => valoriLangaEticheta(L, re, ex, nu), unData = s => date(s).slice(0, 1), unInt = s => { const i = interval(s); return i ? [i] : []; };
  f.totalLuna = una(/total(valoare)?(a)?factur(a|ii)curent|valoarefacturacurenta|totaldeplatafacturacurenta/, bani)[0];
  // „Total factură curentă”: fără TVA, TVA, cu TVA
  const tf = L.map(r => (/total(valoare)?(a)?factur(a|ii)curent/.test(r.k) ? bani(r.t) : [])).find(b => b.length >= 3 && Math.abs(b[0] + b[1] - b[2]) < 0.02);
  if (tf) f.totalLuna = tf[2];
  f.sold = una(/sold(ul)?(anterior|restant|precedent)|facturineachitate/, bani)[0];
  f.totalPlata = una(/solddeplata|totaldeplata/, bani, /facturacurenta/)[0] ?? (f.totalLuna != null ? rot(f.totalLuna + (f.sold || 0)) : undefined);
  if (f.totalLuna == null && f.totalPlata != null && !f.sold) f.totalLuna = f.totalPlata;
  const per = una(/perioada(de)?factur/, unInt)[0] || kw.map(r => r.interval).find(Boolean) || L.map(r => (/perioada/.test(r.k) ? interval(r.t) : null)).find(Boolean); if (per) [f.deLa, f.panaLa] = per;
  f.scadenta = una(/scaden/, unData)[0]; f.emisa = una(/data(de)?emiter|datafacturii|dindata/, unData)[0];
  const sn = L.map(r => fara(r.t).match(/seri[ae]\s*:?\s*([a-z][a-z ]{0,9}?)\s*,?\s*(?:nr|numar)\.?\s*:?\s*(\d{4,14})/)).find(Boolean); if (sn) f.numar = `${sn[1].toUpperCase()} ${sn[2]}`; else { const m = L.map(r => fara(r.t).match(/(?:nr\.?|numar) factura\s*:?\s*(\d{4,14})/)).find(Boolean); if (m) f.numar = m[1]; }
  const rv = L.find(r => /(verificare|revizi)\w*.*expira/.test(r.k) && date(r.t).length); if (rv) f.revizie = date(rv.t).at(-1);

  // rândul contorului: index nou − index vechi = m³, iar m³ × puterea calorică = kWh
  let rc = null;
  for (const r of L.flatMap((r, i) => [r, L[i + 1] && { t: `${r.t}  ${L[i + 1].t}`, sub: L[i + 2]?.k }].filter(Boolean).map(x => ({ t: x.t, sub: x.sub ?? L[i + 1]?.k })))) {
    const n = numere(r.t); if (n.length < 5 || n.length > 14) continue;
    const kwhR = n.flat().find(x => kw.some(g => Math.abs(g.q - x.n) < 0.6) || Math.abs(x.n - f.consum) < 0.6); if (!kwhR) continue;
    for (let i = 0; i + 1 < n.length && f.mc == null; i++) for (const a of n[i]) for (const b of n[i + 1]) for (const c of n.flat())
      if (f.mc == null && b.n > a.n && Math.abs(b.n - a.n - c.n) < 0.0011 && c.n > 0) { const p = n.flat().find(x => x.n > 8 && x.n < 13 && x.z >= 2 && Math.abs(c.n * x.n - kwhR.n) < Math.max(0.6, kwhR.n * 0.001)); if (p) Object.assign(f, { indexVechi: a.n, indexNou: b.n, mc: c.n, pcs: p.n, kwhContor: kwhR.n }); }
    if (f.mc != null) { rc = r; break; }
  }
  const mod = s => { const k = cheie(s); return /autocit/.test(k) ? ['autocitit'] : /estimat|estimare|conventie/.test(k) ? ['estimat'] : /citit|citire/.test(k) ? ['citit'] : []; };
  f.citire = (rc && mod(`${rc.t} ${rc.sub || ''}`)[0]) || una(/modstabilireindex|tipcitire/, s => mod(s.replace(/mod stabilire index/i, '')))[0];
  return f;
}

export function analizeazaGaz(f) {
  const C = [], DA = 'ok', VER = 'verifica', NU = 'nu', R = f.randuri || [];
  const adauga = (id, stare, titlu, text, o = {}) => C.push({ id, stare, titlu, text, dif: 0, ...o }), S = (a, k) => rot(a.reduce((s, r) => s + k(r), 0));
  const cotaImpl = (f.panaLa || '2026-12-31') >= '2025-08-01' ? 0.21 : 0.19, tvaR = r => r.tva ?? rot(r.v * (r.cota ?? cotaImpl)), cu = r => r.v + tvaR(r);
  const total = S(R, r => r.v), tva = f.tva ?? S(R, tvaR), calc = rot(total + tva), totalLuna = f.totalLuna ?? calc, sold = f.sold || 0, totalPlata = f.totalPlata ?? rot(totalLuna + sold);
  const nz = f.deLa && f.panaLa ? zile(f.deLa, f.panaLa) : null, deGaz = R.filter(r => r.um === 'kWh'), servicii = R.filter(r => r.tip === 'serviciu' && r.v > 0);

  const d = rot(calc - totalLuna);
  if (Math.abs(d) <= 0.011 * R.length + 0.02) adauga('suma', DA, 'Adunarea rândurilor', `Am refăcut înmulțirea la ${R.length === 1 ? 'singurul rând' : `cele ${R.length} rânduri`} și am adunat TVA. Am obținut ${lei(calc)}, la fel ca pe factură.`);
  else adauga('suma', VER, 'Adunarea rândurilor', `Rândurile pe care le-am citit fac ${lei(calc)}, cu TVA. Pe factură scrie ${lei(totalLuna)}.`, { dif: Math.abs(d), normal: 'Cel mai des, un rând nu a putut fi citit din PDF.', faci: 'Compară tabelul de mai jos cu factura și vezi ce rând lipsește.' });
  const cuT = R.filter(r => r.tva != null), rele = cuT.filter(r => Math.abs(r.tva - rot(r.v * cotaImpl)) > 0.021);
  if (!cuT.length) adauga('tva', NU, 'Calculul TVA', 'Nu am găsit TVA la fiecare rând.');
  else if (rele.length) rele.forEach(r => adauga('tva', VER, `TVA la „${r.nume}”`, `${nr(cotaImpl * 100)}% din ${lei(r.v)} înseamnă ${lei(rot(r.v * cotaImpl))}. Pe factură scrie ${lei(r.tva)}.`, { dif: Math.abs(r.tva - r.v * cotaImpl), normal: 'Poate fi o corecție pentru o perioadă cu altă cotă.', faci: 'Întreabă furnizorul ce cotă s-a aplicat.' }));
  else adauga('tva', DA, 'Calculul TVA', `TVA este ${nr(cotaImpl * 100)}% la fiecare rând. În total, ${lei(tva)}.`);

  if (f.indexVechi != null && f.indexNou != null) {
    const a = rot(f.indexNou - f.indexVechi, 3), m = f.mc ?? a;
    if (Math.abs(a - m) <= 0.5) adauga('index', DA, 'Consumul din contor', `${nr(f.indexNou, 3)} − ${nr(f.indexVechi, 3)} = ${nr(a, 3)} m³, la fel ca pe factură.`);
    else adauga('index', VER, 'Consumul din contor', `Între cele două citiri sunt ${nr(a, 3)} m³, dar pe factură sunt ${nr(m, 3)} m³.`, { dif: Math.abs(a - m) * totalLuna / m, normal: 'Poate fi un contor schimbat sau o regularizare.', faci: 'Cere furnizorului citirile folosite.' });
    if (f.pcs && f.mc) adauga('pcs', DA, 'Transformarea în kWh', `${nr(f.mc, 3)} m³ × ${nr(f.pcs, 3)} = ${nr(rot(f.mc * f.pcs, 3), 3)} kWh. Al doilea număr arată câtă energie are un metru cub de gaz.`);
  } else adauga('index', NU, 'Consumul din contor', 'Nu am găsit ambele citiri ale contorului.');
  if (f.citire === 'estimat') adauga('estimat', VER, 'Consumul este estimat', 'Contorul nu a fost citit pentru această factură.', { normal: 'Este permis și frecvent. Diferența se corectează după citirea contorului.', faci: 'Transmite indexul real în perioada scrisă pe factură.' });

  // limitarea prin lege
  const lim = R.filter(r => r.tip === 'limitare'), inLim = f.deLa && f.panaLa && f.deLa <= LIMITARE[1] && f.panaLa >= LIMITARE[0], casa = -S(lim, cu);
  if (lim.length && casa > 0) {
    const qk = rot(Math.abs(lim.reduce((s, r) => s + r.q, 0)), 3), tot = Math.abs(qk - f.consum) < 1;
    adauga('limitare', tot || !inLim || f.panaLa > LIMITARE[1] ? DA : VER, 'Reducerea prin lege', `${inLim ? 'Statul limitează' : 'Statul a limitat'} prețul la gaze pentru casnici. Așa ai plătit cu ${lei(casa)} mai puțin, cu TVA. ${tot ? 'Reducerea acoperă tot consumul.' : `Reducerea acoperă ${nr(qk, 1)} kWh din ${nr(f.consum, 1)} kWh.`} ${inLim ? `Se aplică până la ${zi(LIMITARE[1])}.` : 'Era regula din perioada acestei facturi.'}`, tot ? {} : { normal: 'Pentru o parte din perioadă, prețul din contract poate fi deja mai mic.', faci: 'Întreabă furnizorul de ce restul consumului nu are reducere.' });
  } else if (inLim) adauga('limitare', NU, 'Limitarea prețului', `Până la ${zi(LIMITARE[1])}, casnicii plătesc prețul mai mic dintre cel din contract și cel calculat după OUG 12/2026. Nu am găsit un rând separat pentru asta. Este normal dacă prețul din contract e deja mai mic.`);

  const gz = R.filter(r => r.tip === 'gaz' && r.q > 0);
  if (f.finale.length && gz.length === 1 && lim.length) {
    const bun = f.finale.filter(a => { const l = lim.find(r => String(r.interval) === String(a.interval)); return l && Math.abs((gz[0].p - Math.abs(l.p)) * (1 + cotaImpl) - a.p) < 0.00006; }).length;
    if (bun === f.finale.length) adauga('final', DA, 'Prețul final scris pe factură', `${f.finale.map(a => pret(a.p)).join(', apoi ')}, cu TVA. Am refăcut calculul și se potrivește.`);
    else adauga('final', NU, 'Prețul final scris pe factură', 'Nu am putut reface prețul final pentru toate perioadele.');
  }
  const cp = f.compozitie.filter(c => c.tip !== 'total'), un = cp.filter((c, i) => cp.findIndex(y => y.tip === c.tip) === i), sp = un.reduce((s, c) => s + c.p, 0), imp = gz.length === 1 && un.length > 1 && un.length === cp.length && Math.abs(sp - gz[0].p) < 0.00006;
  if (imp) adauga('compozitie', DA, 'Din ce este format prețul', `${un.map(c => `${c.tip === 'gaz' ? 'gazul' : EXPLICATII_GAZ[c.tip][0].toLowerCase()} ${nr(c.p, 5)}`).join(' + ')} = ${pret(gz[0].p)}, fără TVA și înainte de reducere.`);

  servicii.forEach(r => adauga('serviciu', VER, `„${r.nume}” nu este gaz`, `Plătești ${lei(cu(r))}, cu TVA, pentru un serviciu separat. Fără el, factura ar fi fost ${lei(rot(totalLuna - cu(r)))}.`, { dif: cu(r), normal: 'Poate l-ai cerut chiar tu, de exemplu pentru asistență sau pentru verificarea centralei.', faci: 'Verifică dacă îl mai vrei și ce condiții de renunțare are.' }));

  const pE = gz.length ? gz.reduce((s, r) => s + r.q * r.p, 0) / gz.reduce((s, r) => s + r.q, 0) : null, pF = f.consum ? deGaz.reduce((s, r) => s + cu(r), 0) / f.consum : null;
  if (pE) adauga('contract', NU, 'Prețul din contract', `Pe factură, gazul costă ${pret(rot(pE, 5))}, fără TVA${lim.length ? ' și înainte de reducere' : ''}. Compară-l cu cel din contract.`);

  if (f.revizie && f.emisa) { const r = zile(f.emisa, f.revizie) - 1;
    if (r < 90) adauga('revizie', VER, 'Verificarea instalației de gaz', r < 0 ? `Pe factură, verificarea sau revizia a expirat la ${zi(f.revizie)}.` : `Verificarea sau revizia expiră la ${zi(f.revizie)}.`, { normal: 'Poate ai făcut-o deja, iar furnizorul nu a actualizat data.', faci: 'Programează o firmă autorizată de ANRE. Ține de siguranța casei.' });
    else adauga('revizie', DA, 'Verificarea instalației de gaz', `Este valabilă până la ${zi(f.revizie)}, conform facturii.`); }
  const du = R.filter((r, i) => R.findIndex(y => y.nume === r.nume && y.q === r.q && y.v === r.v && String(y.interval) === String(r.interval)) !== i);
  if (du.length) du.forEach(r => adauga('dublu', VER, `„${r.nume}” apare de mai multe ori`, `Rândul de ${lei(r.v)} se repetă identic.`, { dif: Math.abs(cu(r)), normal: 'Poate fi repetat într-un rezumat.', faci: 'Întreabă furnizorul de ce apare de două ori.' }));
  else if (R.length > 1) adauga('dublu', DA, 'Costuri repetate', 'Nu am găsit rânduri identice, facturate de două ori.');
  if (sold > 0) adauga('sold', VER, 'Sumă veche de plată', `Totalul include ${lei(sold)} din facturi mai vechi.`, { dif: sold, normal: 'Dacă ai plătit de curând, poate plata nu era înregistrată.', faci: 'Verifică plățile din aplicația băncii înainte să plătești din nou.' });
  if (Math.abs(totalPlata - totalLuna - sold) > 0.06) adauga('plata', VER, 'Totalul de plată', `Costul facturii și sumele găsite fac ${lei(rot(totalLuna + sold))}, dar totalul de plată este ${lei(totalPlata)}.`, { dif: Math.abs(totalPlata - totalLuna - sold), normal: 'De obicei este un sold sau o plată în avans pe care nu am citit-o.', faci: 'Caută pe factură „sold” sau „credit”.' });

  C.sort((p, q) => [VER, DA, NU].indexOf(p.stare) - [VER, DA, NU].indexOf(q.stare) || q.dif - p.dif);
  const G = {}; R.forEach(r => { const g = EXPLICATII_GAZ[r.tip][2]; G[g] = (G[g] || 0) + r.v; });
  if (imp) { const re = un.filter(c => EXPLICATII_GAZ[c.tip][2] === 'retea').reduce((s, c) => s + c.p, 0) * gz[0].q; G.retea = rot((G.retea || 0) + re); G.gaz = rot(G.gaz - re); }
  if (tva) G.tva = tva;
  return { C, R, G, estimat: false, total, tva, cota: cotaImpl, totalLuna, sold, totalPlata, zile: nz, pE, pF, fix: 0, casa, peZi: nz ? f.consum / nz : null, leiZi: nz ? totalLuna / nz : null };
}
