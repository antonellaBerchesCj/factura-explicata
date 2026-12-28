// Reface calculul facturii și spune ce se potrivește, ce merită verificat și ce nu poate fi verificat.
import { rot, zile } from './cititor.js';
import { TARIFE, tarifePentru, cotaTva, ZONE, REGULARIZARI } from './tarife.js';

export const lei = n => n.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' lei';
export const nr = (n, z = 0) => n.toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: z });
export const pret = n => n.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 6 }) + ' lei/kWh';
export const zi = s => s ? s.split('-').reverse().join('.') : '';

export const EXPLICATII = {
  energie: ['Energia consumată', 'Prețul curentului propriu-zis, stabilit în contract. Aici diferă furnizorii între ei.', 'furnizor'],
  introducere: ['Introducerea în rețea', 'Costul pentru ca centralele să trimită curentul în rețea.', 'retea'],
  distributie: ['Distribuție', 'Aducerea curentului prin rețeaua locală până la tine. Prețul e fixat de ANRE, pe zone.', 'retea'],
  transport: ['Transport', 'Drumul curentului prin liniile mari, de la centrale spre zona ta.', 'retea'],
  sistem: ['Serviciul de sistem', 'Costul menținerii rețelei naționale în echilibru.', 'retea'],
  certificate: ['Certificate verzi', 'Contribuție care susține energia din vânt, soare și alte surse regenerabile.', 'taxe'],
  cogenerare: ['Cogenerare', 'Contribuție pentru centralele care produc curent și căldură în același timp.', 'taxe'],
  cfd: ['Contribuția CfD', 'Contribuție foarte mică pentru centrale noi, cu poluare redusă.', 'taxe'],
  acciza: ['Acciză', 'O taxă către stat pentru fiecare kWh.', 'taxe'],
  abonament: ['Abonament', 'O sumă fixă, pe care o plătești indiferent cât consumi.', 'furnizor'],
  reactiva: ['Energie reactivă', 'Apare de obicei la motoare și echipamente mari. La o locuință este neobișnuită.', 'altele'],
  penalitati: ['Penalități', 'Cost pentru plata cu întârziere.', 'altele'],
  regularizare: ['Regularizare', 'O corecție pentru o perioadă trecută.', 'corectii'],
  reducere: ['Reducere sau tichet', 'O sumă care se scade din factură.', 'altele'],
  limitare: ['Plafonare prin lege', 'Statul a limitat prețul curentului. Diferența se scade din factură.', 'furnizor'],
  estimat: ['Sume estimate anterior', 'Bani deja facturați pentru un consum aproximativ.', 'altele'],
  prosumator: ['Energie livrată în rețea', 'Energia produsă de panourile tale.', 'altele'],
};
export const GRUPE = { furnizor: 'Energie (furnizor)', retea: 'Rețea', taxe: 'Contribuții și acciză', corectii: 'Corecții', altele: 'Altele', tva: 'TVA' };
const TARIFATE = ['distributie', 'transport', 'introducere', 'sistem', 'certificate', 'cogenerare', 'cfd', 'acciza'];
const OBLIGATORII = ['distributie', 'transport', 'sistem', 'certificate', 'cogenerare', 'cfd', 'acciza'];
const sum = (a, k = r => r.v) => a.reduce((s, x) => s + k(x), 0);

// Pentru lunile fără valoare confirmată luăm cel mai apropiat tarif cunoscut. Se folosește doar la estimare.
const apropiat = (tip, d, zona) => { const g = t => Math.min(Math.abs(Date.parse(t.de) - Date.parse(d)), Math.abs(Date.parse(t.la) - Date.parse(d))); return TARIFE.filter(t => t.tip === tip && (!t.zona || t.zona === zona)).sort((a, b) => g(a) - g(b))[0]; };

// Când nu avem rândurile facturii, le estimăm din consum, prețul energiei și tarifele oficiale.
export function estimeaza(f, pretEnergie, zona) {
  if (!f.consum || !pretEnergie || !zona || !f.deLa || !f.panaLa) return null;
  const R = [{ tip: 'energie', nume: 'Energie', q: f.consum, p: pretEnergie, v: rot(f.consum * pretEnergie), est: true }];
  for (const tip of OBLIGATORII) {
    if (tip === 'cfd' && f.panaLa < '2025-04-01') continue; // contribuția a apărut la 1 aprilie 2025
    let T = tarifePentru(tip, f.deLa, f.panaLa, zona);
    if (!T.length) { const c = apropiat(tip, f.deLa, zona); if (!c) return null; T = [{ ...c, de: f.deLa, la: f.panaLa }]; }
    let p = 0, z = 0;
    for (const t of T) { const d = zile(t.de > f.deLa ? t.de : f.deLa, t.la < f.panaLa ? t.la : f.panaLa); p += t.v[0] * d; z += d; }
    p /= z; R.push({ tip, nume: EXPLICATII[tip][0], q: f.consum, p, v: rot(f.consum * p), est: true });
  }
  return R;
}

export function analizeaza(f, x = {}) {
  const C = [], adauga = (id, stare, titlu, text, o = {}) => C.push({ id, stare, titlu, text, dif: 0, ...o });
  const DA = 'ok', VER = 'verifica', NU = 'nu';
  let R = f.randuri || [], estimat = false;
  const zona = x.zona || f.zona;
  if (!R.length) { const e = estimeaza(f, x.pretEnergie, zona); if (e) { R = e; estimat = true; } }
  const inBaza = R, total = rot(sum(R));
  const cota = f.cota ?? cotaTva(f.panaLa || '2026-12-31');
  const faraTva = f.faraTva ?? (R.length ? total : null), bazaTva = f.bazaTva ?? faraTva;
  const tva = f.tva ?? (bazaTva != null ? rot(bazaTva * cota) : null);
  const totalLuna = f.totalLuna ?? (faraTva != null ? rot(faraTva + tva) : null);
  const sold = f.sold || 0, totalPlata = f.totalPlata ?? (totalLuna != null ? rot(totalLuna + sold + (f.penalitati || 0) + (f.reducere || 0)) : null);
  const nz = f.deLa && f.panaLa && !f.facturatAnterior ? zile(f.deLa, f.panaLa) : null;

  const nRand = R.reduce((s, r) => s + (r.nr || 1), 0), cate = nRand === 1 ? 'singurul rând' : `${nRand} ${nRand % 100 > 19 || nRand % 100 === 0 ? 'de ' : ''}rânduri`;
  // 1. rândurile adunate dau totalul?
  if (estimat && f.totalLuna != null) {
    const asteptat = rot(total * (1 + cota)), d = rot(f.totalLuna - asteptat);
    if (Math.abs(d) <= Math.max(1, asteptat * 0.03)) adauga('estimare', DA, 'Totalul lunii', `Din consum și tarife ne așteptam la circa ${lei(asteptat)}. Pe factură scrie ${lei(f.totalLuna)}, deci foarte aproape.`);
    else adauga('estimare', VER, 'Totalul lunii', `Din consum și tarife ne așteptam la circa ${lei(asteptat)}. Pe factură scrie ${lei(f.totalLuna)}.`, { dif: Math.abs(d), normal: 'Factura poate conține un abonament, o regularizare sau un alt preț al energiei.', faci: 'Caută în anexă un rând pe care nu l-ai introdus aici.' });
  } else if (!estimat && R.length && f.faraTva != null) {
    const d = rot(total - f.faraTva);
    if (Math.abs(d) <= 0.011 * R.length + 0.03) adauga('suma', DA, 'Adunarea rândurilor', `Am adunat ${cate} și am obținut ${lei(total)}, la fel ca pe factură.`);
    else adauga('suma', VER, 'Adunarea rândurilor', `Rândurile pe care le-am citit fac ${lei(total)}. Pe factură, totalul fără TVA este ${lei(f.faraTva)}.`, { dif: Math.abs(d), citire: true, normal: 'Cel mai des, un rând nu a putut fi citit din PDF. Poate fi și o corecție pentru o lună trecută.', faci: 'Compară tabelul de mai jos cu anexa facturii și vezi ce rând lipsește.' });
  } else if (!estimat) adauga('suma', NU, 'Adunarea rândurilor', R.length ? 'Nu am găsit totalul fără TVA, ca să îl comparăm cu rândurile.' : 'Nu am găsit rândurile cu detalii. De obicei sunt în anexa facturii.');

  // rânduri la care cantitate × preț nu dă valoarea
  for (const r of R.filter(r => r.gresit)) {
    const a = rot(r.q * r.p), d = rot(r.v - a);
    adauga('rand', VER, `Calculul la „${EXPLICATII[r.tip][0]}”`, `${nr(r.q, 2)} × ${nr(r.p, 6)} fac ${lei(a)}, dar pe factură scrie ${lei(r.v)}.`, { dif: Math.abs(d), normal: 'Poate fi o corecție inclusă în același rând.', faci: 'Cere furnizorului calculul acestui rând.' });
  }

  // corecții pentru perioade trecute
  for (const g of f.regularizari || []) {
    const n = EXPLICATII[g.ce][0], an = g.interval && g.interval[0].slice(0, 4) === g.interval[1].slice(0, 4) ? g.interval[0].slice(0, 4) : null, of = REGULARIZARI[g.ce]?.[an];
    if (Math.abs(g.qNou - g.qVechi) < 1) adauga('regkwh', DA, `Corecția la „${n}”`, `Aceiași ${nr(g.qNou)} kWh au fost scăzuți la prețul vechi și calculați din nou la prețul final. Diferența este ${lei(g.v)}, fără TVA.`);
    else adauga('regkwh', VER, `Corecția la „${n}”`, `Au fost calculați din nou ${nr(g.qNou)} kWh, dar s-au scăzut doar ${nr(g.qVechi)} kWh.`, { dif: Math.abs(g.qNou - g.qVechi) * g.pNou * (1 + cota), normal: 'Poate restul a fost scăzut pe altă factură.', faci: 'Întreabă furnizorul de ce nu sunt aceiași kWh.' });
    if (of) { if (Math.abs(g.pNou - of) <= of * 0.002) adauga('regpret', DA, 'Prețul final al corecției', `${pret(g.pNou)}, valoarea stabilită pentru anul ${an}.`); else adauga('regpret', VER, 'Prețul final al corecției', `Pe factură este ${pret(rot(g.pNou, 6))}. Valoarea cunoscută de noi pentru ${an} este ${pret(of)}.`, { dif: Math.abs(g.pNou - of) * g.qNou * (1 + cota), normal: 'Lista noastră poate să nu fie la zi.', faci: 'Întreabă furnizorul ce ordin ANRE a aplicat.' }); }
    else adauga('regpret', NU, 'Prețul final al corecției', 'Nu avem o valoare de comparație pentru perioada aceasta.');
  }
  const obisnuita = !f.doarRegularizare;

  // 2. TVA
  if (f.cote) {
    const rele = f.cote.filter(x => Math.abs(rot(x.baza * x.c) - x.tva) > 0.02);
    if (!rele.length) adauga('tva', DA, 'TVA', `${f.cote.map(x => `${nr(x.c * 100)}% din ${lei(x.baza)} = ${lei(x.tva)}`).join('; ')}${f.cote.some(x => x.c === 0.19) && f.cote.some(x => x.c === 0.21) ? '. Sunt două cote pentru că TVA s-a schimbat la 1 august 2025.' : '.'}`);
    else rele.forEach(x => adauga('tva', VER, `TVA de ${nr(x.c * 100)}%`, `${nr(x.c * 100)}% din ${lei(x.baza)} înseamnă ${lei(rot(x.baza * x.c))}. Pe factură scrie ${lei(x.tva)}.`, { dif: Math.abs(x.baza * x.c - x.tva), normal: 'Poate fi o diferență de rotunjire pe rânduri.', faci: 'Întreabă furnizorul cum a calculat.' }));
  } else if (f.tva != null && bazaTva != null) {
    const a = rot(bazaTva * cota), d = rot(f.tva - a), p = nr(cota * 100);
    if (Math.abs(d) <= 0.06) adauga('tva', DA, 'TVA', `${p}% din ${lei(bazaTva)} înseamnă ${lei(a)}, la fel ca pe factură.`);
    else adauga('tva', VER, 'TVA', `${p}% din ${lei(bazaTva)} înseamnă ${lei(a)}. Pe factură scrie ${lei(f.tva)}.`, { dif: Math.abs(d), normal: 'Factura poate conține și sume cu altă cotă de TVA, de exemplu corecții mai vechi.', faci: 'Întreabă furnizorul ce cotă s-a aplicat fiecărui rând.' });
  } else if (!estimat) adauga('tva', NU, 'TVA', 'Nu am găsit suma TVA pe factură.');

  // 3. indexuri
  if (f.indexVechi != null && f.indexNou != null && f.consum) {
    const kt = f.constanta || 1, a = rot((f.indexNou - f.indexVechi) * kt, 2), d = f.consum - a;
    if (Math.abs(d) <= 1) adauga('index', DA, 'Consumul din contor', `${nr(f.indexNou)} − ${nr(f.indexVechi)}${kt > 1 ? ` × ${nr(kt)} (constanta contorului)` : ''} = ${nr(a)} kWh, la fel ca pe factură.`);
    else if (f.facturatAnterior && Math.abs(a - f.facturatAnterior - f.consum) <= 1) adauga('index', DA, 'Consumul din contor', `Contorul arată ${nr(a)} kWh. Dintre aceștia, ${nr(f.facturatAnterior)} kWh erau deja pe facturile vechi. Au rămas ${nr(f.consum)} kWh, la fel ca pe factură.`);
    else adauga('index', VER, 'Consumul din contor', `Între cele două citiri sunt ${nr(a)} kWh, dar pe factură scrie un consum de ${nr(f.consum)} kWh.`, { dif: totalLuna ? Math.abs(d) * totalLuna / f.consum : 0, normal: 'Se întâmplă după schimbarea contorului, la o regularizare sau dacă un contor vechi are o constantă de înmulțire.', faci: 'Caută pe factură cuvântul „regularizare” sau „constantă”.' });
  } else if (obisnuita) adauga('index', NU, 'Consumul din contor', 'Nu am găsit ambele citiri ale contorului.');
  if (f.citire === 'partial') adauga('estimat', VER, 'O parte din consum este estimată', 'Contorul a fost citit, dar pentru ultimele zile din perioadă furnizorul a folosit un consum aproximativ.', { normal: 'Este permis și frecvent. Diferența se corectează la următoarea citire.', faci: `Compară contorul de acasă cu indexul ${nr(f.indexNou)} de pe factură.` });
  { const s = R.find(r => r.tip === 'estimat'); if (s) adauga('scazut', DA, 'Sumele estimate anterior', `Furnizorul a scăzut ${lei(-s.v)}, fără TVA: ce facturase deja pe estimare pentru ${nr(s.kwh)} kWh. Astfel, nu plătești de două ori aceeași perioadă.`); }
  if (f.citire === 'estimat') adauga('estimat', VER, 'Consumul este estimat', 'Contorul nu a fost citit pentru această factură. Furnizorul a folosit un consum aproximativ.', { normal: 'Este permis și frecvent. Diferența se corectează când contorul este citit.', faci: `Compară contorul de acasă cu ${f.indexNou != null ? `indexul ${nr(f.indexNou)} de pe factură` : 'indexul de pe factură'}. Dacă diferă mult, transmite indexul real.` });



  // 4. consumul față de anul trecut
  const an = f.consumAnTrecut;
  if (an && f.consum && !(f.consum < 0) && !f.facturatAnterior) { // o corecție nu se compară cu o lună obișnuită
    const p = Math.round((f.consum / an - 1) * 100), peZi = nz ? (f.consum - an) / nz : 0;
    if (p > 30 && (peZi > 1 || !nz)) adauga('consum', VER, 'Consumul față de anul trecut', `Ai consumat ${nr(f.consum)} kWh, cu ${p}% mai mult decât în aceeași perioadă a anului trecut (${nr(an)} kWh).`, { dif: totalLuna ? (f.consum - an) * totalLuna / f.consum : 0, normal: 'Încălzire electrică, un aparat nou, mai multe persoane în casă sau o perioadă mai lungă.', faci: 'Notează indexul contorului azi și peste 24 de ore. Diferența este consumul tău pe o zi.' });
    else adauga('consum', DA, 'Consumul față de anul trecut', `Ai consumat ${nr(f.consum)} kWh față de ${nr(an)} kWh anul trecut (${p > 0 ? '+' : ''}${p}%). ${p > 30 ? 'În procente pare mult, dar înseamnă cel mult 1 kWh în plus pe zi.' : 'Nu este o creștere neobișnuită.'}`);
  }

  // 5. prețul din contract
  const en = R.filter(r => r.tip === 'energie' && r.q), kE = sum(en, r => r.q), pE = en.length ? sum(en, r => r.q * r.p) / ((f.consum > 0 && kE > f.consum + 1 ? f.consum : kE) || 1) : null; // achiziția și furnizarea sunt pe aceiași kWh
  const scazut = R.find(r => r.tip === 'estimat')?.v || 0, pF = totalLuna && f.consum > 0 ? (totalLuna - scazut * (1 + cota)) / f.consum : null;
  if (!estimat && obisnuita && pE) adauga('contract', NU, 'Prețul din contract', `Pe factură, energia costă ${pret(rot(pE, 5))}, fără TVA${R.some(r => r.tip === 'limitare') ? ' și înainte de plafonare' : ''}. ${R.some(r => r.tip === 'energie' && /oug|plafon/i.test(r.nume)) ? 'Este prețul plafonat prin lege, nu cel din contract.' : 'Compară-l cu cel din contract.'}`);

  // 6. tarifele oficiale
  if (!obisnuita) { /* la o corecție nu sunt tarife curente de comparat */ }
  else if (!estimat && R.length && f.deLa) {
    const bune = [], dif = [], fara = [];
    let zonaGasita = zona;
    for (const tip of TARIFATE) {
      const rs = R.filter(r => r.tip === tip && r.q > 0 && !r.dedus); if (!rs.length) continue;
      const per = {}; rs.forEach(r => { const i = r.interval || [f.deLa, f.panaLa]; (per[i] ||= { i, p: 0, q: r.q, v: 0, et: new Set() }); const o = per[i];
        if (!o.et.has(r.nume + r.p)) { o.p += tip === 'distributie' || !o.et.size ? r.p : 0; o.et.add(r.nume + r.p); } o.v += r.v; });
      for (const o of Object.values(per)) {
        const T = tarifePentru(tip, o.i[0], o.i[1], tip === 'distributie' ? zona : null), nume = tip === 'cfd' ? 'contribuția CfD' : EXPLICATII[tip][0].toLowerCase();
        const vals = T.flatMap(t => t.v);
        if (!vals.length || T.every(t => t.est)) { if (!fara.includes(nume)) fara.push(nume); continue; }
        const trece = T.some(t => t.de > o.i[0] || t.la < o.i[1]) && T.length > 1 && (tip !== 'distributie' || zona);
        const aproape = v => Math.abs(o.p - v) <= Math.max(v * 0.006, 0.0000006);
        const bun = vals.some(aproape) || (trece && o.p >= Math.min(...vals) * 0.994 && o.p <= Math.max(...vals) * 1.006);
        if (bun) { bune.push(nume); if (tip === 'distributie' && !zonaGasita) zonaGasita = T.find(t => t.v.some(aproape))?.zona; }
        else if (T.some(t => t.est)) fara.push(nume);
        else { const v = vals.reduce((a, b) => Math.abs(b - o.p) < Math.abs(a - o.p) ? b : a); dif.push({ tip, nume, p: o.p, v, q: o.q }); }
      }
    }
    if (bune.length) adauga('tarife', DA, 'Tarifele fixate de ANRE', `Se potrivesc cu valorile cunoscute de noi: ${[...new Set(bune)].join(', ')}.${!zona && zonaGasita ? ` Tariful de distribuție corespunde zonei ${ZONE[zonaGasita]}.` : ''}`);
    for (const d of dif) {
      const l = Math.abs(d.p - d.v) * Math.abs(d.q) * (1 + cota);
      if (l < 0.05) continue;
      adauga('tarif', VER, `Tariful pentru ${d.nume}`, `Pe factură este ${pret(rot(d.p, 6))}. Valoarea cunoscută de noi pentru perioada ta este ${pret(d.v)}. Diferența: ${lei(l)}, cu TVA.`, { dif: l, normal: 'Lista noastră poate să nu aibă ultimul ordin ANRE, sau factura poate acoperi două perioade cu tarife diferite. Verifică și dacă zona de rețea este cea corectă.', faci: 'Cere furnizorului ordinul ANRE pe care l-a aplicat.' });
    }
    if (fara.length) adauga('tarifnu', NU, 'Tarife fără valoare de comparație', `Nu avem o valoare confirmată pentru perioada ta la: ${[...new Set(fara)].join(', ')}.`);
  } else if (!estimat) adauga('tarifnu', NU, 'Tarifele fixate de ANRE', 'Ne lipsesc perioada sau rândurile cu detalii.');

  // 7. rânduri repetate
  if (f.repetate?.length) for (const r of f.repetate) adauga('dublu', VER, `„${EXPLICATII[r.tip][0]}” apare de mai multe ori`, `Rândul de ${lei(r.v)} apare de mai multe ori, cu aceeași perioadă, cantitate și preț.`, { dif: Math.abs(r.v) * (1 + cota), normal: 'Poate fi doar repetat în rezumat sau poate reprezenta două perioade nemarcate.', faci: 'Întreabă furnizorul de ce apare de două ori.' });
  else if (R.length > 2 && !estimat) adauga('dublu', DA, 'Taxe repetate', 'Nu am găsit rânduri identice, facturate de două ori.');

  // 8. sume vechi, energie reactivă, contract
  const a = totalLuna != null ? rot(totalLuna + sold + (f.penalitati || 0) + (f.reducere || 0)) : null;
  if (f.totalPlata != null && a != null && Math.abs(f.totalPlata - a) > 0.06 && Math.abs(f.totalPlata - totalLuna - sold) > 0.06)
    adauga('plata', VER, 'Totalul de plată', `Costul lunii și sumele găsite de noi fac ${lei(a)}, dar totalul de plată este ${lei(f.totalPlata)}.`, { dif: Math.abs(f.totalPlata - a), citire: true, normal: 'De obicei este un sold, o reducere sau o plată în avans pe care nu am citit-o.', faci: 'Caută pe prima pagină „sold”, „restanțe” sau „credit”.' });
  if (sold > 0) adauga('sold', VER, 'Sumă veche de plată', `Totalul include ${lei(sold)} din facturi mai vechi${f.emisa ? `, neplătite la ${zi(f.emisa)}` : ''}.`, { dif: sold, normal: 'Dacă ai plătit de curând, poate plata nu era înregistrată când s-a emis factura.', faci: 'Verifică plățile din aplicația băncii înainte să plătești din nou.' });
  const rea = R.filter(r => r.tip === 'reactiva' && Math.abs(r.v) > 0.01);
  if (rea.length) adauga('reactiva', VER, 'Energie reactivă', `Ai plătit ${lei(sum(rea))} pentru energie reactivă. La o locuință este neobișnuit.`, { dif: sum(rea) * (1 + cota), normal: 'Poate apărea la pompe, ateliere sau motoare mari.', faci: 'Întreabă furnizorul de ce se aplică la locul tău de consum.' });
  if (f.expira && f.emisa) { const r = zile(f.emisa, f.expira) - 1; if (r < 60 && r > -400) adauga('expira', VER, 'Contractul sau oferta', `Pe factură apare data de ${zi(f.expira)} ca termen al contractului sau ofertei.`, { normal: 'Este posibil să fi acceptat deja o prelungire.', faci: 'Verifică ce preț se aplică după această dată.' }); }

  C.sort((p, q) => [VER, DA, NU].indexOf(p.stare) - [VER, DA, NU].indexOf(q.stare) || q.dif - p.dif);

  // Când se scad sume estimate anterior, costul adevărat al consumului este cel dinainte de scădere.
  const est = R.find(r => r.tip === 'estimat'), lim = sum(R.filter(r => r.tip === 'limitare'));
  const costConsum = est && totalLuna != null ? rot(totalLuna - est.v * (1 + cota)) : totalLuna;
  // împărțirea banilor
  const G = {}; R.forEach(r => { const g = EXPLICATII[r.tip][2]; G[g] = (G[g] || 0) + r.v; });
  if (tva && R.length) G.tva = est ? rot(tva - est.v * cota) : tva;
  return { C, R, G, estimat, total, faraTva, bazaTva, tva, cota: f.cote ? null : cota, totalLuna, costConsum, scazut: est ? rot(est.v * (1 + cota)) : 0, casa: lim < 0 ? rot(-lim * (1 + cota)) : 0, sold, totalPlata, zile: nz, pE, pF, peZi: nz && f.consum ? f.consum / nz : null, leiZi: nz && costConsum ? costConsum / nz : null };
}
