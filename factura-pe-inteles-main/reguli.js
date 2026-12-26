// Reface calculul facturii și spune ce se potrivește, ce merită verificat și ce nu poate fi verificat.
import { rot, zile } from './cititor.js';
import { tarifePentru, cotaTva, ZONE } from './tarife.js';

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
  regularizare: ['Regularizare', 'O corecție pentru perioade trecute.', 'altele'],
  reducere: ['Reducere sau tichet', 'O sumă care se scade din factură.', 'altele'],
  prosumator: ['Energie livrată în rețea', 'Energia produsă de panourile tale.', 'altele'],
};
export const GRUPE = { furnizor: 'Energie (furnizor)', retea: 'Rețea', taxe: 'Contribuții și acciză', altele: 'Altele', tva: 'TVA' };
const TARIFATE = ['distributie', 'transport', 'introducere', 'sistem', 'certificate', 'cogenerare', 'cfd', 'acciza'];
const OBLIGATORII = ['distributie', 'transport', 'sistem', 'certificate', 'cogenerare', 'cfd', 'acciza'];
const sum = (a, k = r => r.v) => a.reduce((s, x) => s + k(x), 0);

// Când nu avem rândurile facturii, le estimăm din consum, prețul energiei și tarifele oficiale.
export function estimeaza(f, pretEnergie, zona) {
  if (!f.consum || !pretEnergie || !zona || !f.deLa || !f.panaLa) return null;
  const R = [{ tip: 'energie', nume: 'Energie', q: f.consum, p: pretEnergie, v: rot(f.consum * pretEnergie), est: true }];
  for (const tip of OBLIGATORII) {
    const T = tarifePentru(tip, f.deLa, f.panaLa, zona);
    if (!T.length) return null;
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
  const nz = f.deLa && f.panaLa ? zile(f.deLa, f.panaLa) : null;

  // 1. rândurile adunate dau totalul?
  if (estimat && f.totalLuna != null) {
    const asteptat = rot(total * (1 + cota)), d = rot(f.totalLuna - asteptat);
    if (Math.abs(d) <= Math.max(1, asteptat * 0.03)) adauga('estimare', DA, 'Totalul lunii', `Din consum și tarife ne așteptam la circa ${lei(asteptat)}. Pe factură scrie ${lei(f.totalLuna)}, deci foarte aproape.`);
    else adauga('estimare', VER, 'Totalul lunii', `Din consum și tarife ne așteptam la circa ${lei(asteptat)}. Pe factură scrie ${lei(f.totalLuna)}.`, { dif: Math.abs(d), normal: 'Factura poate conține un abonament, o regularizare sau un alt preț al energiei.', faci: 'Caută în anexă un rând pe care nu l-ai introdus aici.', cere: `Vă rog să îmi trimiteți calculul detaliat pentru valoarea de ${lei(f.totalLuna)}.` });
  } else if (!estimat && R.length && f.faraTva != null) {
    const d = rot(total - f.faraTva);
    if (Math.abs(d) <= 0.011 * R.length + 0.03) adauga('suma', DA, 'Adunarea rândurilor', `Am adunat ${R.length} rânduri și am obținut ${lei(total)}, la fel ca pe factură.`);
    else adauga('suma', VER, 'Adunarea rândurilor', `Rândurile pe care le-am citit fac ${lei(total)}. Pe factură, totalul fără TVA este ${lei(f.faraTva)}.`, { dif: Math.abs(d), citire: true, normal: 'Cel mai des, un rând nu a putut fi citit din PDF. Poate fi și o corecție pentru o lună trecută.', faci: 'Compară tabelul de mai jos cu anexa facturii și vezi ce rând lipsește.', cere: `Vă rog să îmi explicați din ce rânduri este formată valoarea fără TVA de ${lei(f.faraTva)}.` });
  } else if (!estimat) adauga('suma', NU, 'Adunarea rândurilor', R.length ? 'Nu am găsit totalul fără TVA, ca să îl comparăm cu rândurile.' : 'Nu am găsit rândurile cu detalii. De obicei sunt în anexa facturii.');

  // rânduri la care cantitate × preț nu dă valoarea
  for (const r of R.filter(r => r.gresit)) {
    const a = rot(r.q * r.p), d = rot(r.v - a);
    adauga('rand', VER, `Calculul la „${EXPLICATII[r.tip][0]}”`, `${nr(r.q, 2)} × ${nr(r.p, 6)} fac ${lei(a)}, dar pe factură scrie ${lei(r.v)}.`, { dif: Math.abs(d), normal: 'Poate fi o corecție inclusă în același rând.', faci: 'Cere furnizorului calculul acestui rând.', cere: `La rândul „${r.nume}”, ${nr(r.q, 2)} × ${nr(r.p, 6)} fac ${lei(a)}, iar pe factură apare ${lei(r.v)}. Vă rog să îmi explicați diferența.` });
  }

  // 2. TVA
  if (f.tva != null && bazaTva != null) {
    const a = rot(bazaTva * cota), d = rot(f.tva - a), p = nr(cota * 100);
    if (Math.abs(d) <= 0.06) adauga('tva', DA, 'TVA', `${p}% din ${lei(bazaTva)} înseamnă ${lei(a)}, la fel ca pe factură.`);
    else adauga('tva', VER, 'TVA', `${p}% din ${lei(bazaTva)} înseamnă ${lei(a)}. Pe factură scrie ${lei(f.tva)}.`, { dif: Math.abs(d), normal: 'Factura poate conține și sume cu altă cotă de TVA, de exemplu corecții mai vechi.', faci: 'Întreabă furnizorul ce cotă s-a aplicat fiecărui rând.', cere: `TVA de ${p}% la ${lei(bazaTva)} ar fi ${lei(a)}, iar pe factură apare ${lei(f.tva)}. Vă rog să îmi explicați diferența.` });
  } else if (!estimat) adauga('tva', NU, 'TVA', 'Nu am găsit suma TVA pe factură.');

  // 3. indexuri
  if (f.indexVechi != null && f.indexNou != null && f.consum) {
    const kt = f.constanta || 1, a = rot((f.indexNou - f.indexVechi) * kt, 2), d = f.consum - a;
    if (Math.abs(d) <= 1) adauga('index', DA, 'Consumul din contor', `${nr(f.indexNou)} − ${nr(f.indexVechi)}${kt > 1 ? ` × ${nr(kt)} (constanta contorului)` : ''} = ${nr(a)} kWh, la fel ca pe factură.`);
    else adauga('index', VER, 'Consumul din contor', `Între cele două citiri sunt ${nr(a)} kWh, dar pe factură scrie un consum de ${nr(f.consum)} kWh.`, { dif: totalLuna ? Math.abs(d) * totalLuna / f.consum : 0, normal: 'Se întâmplă după schimbarea contorului, la o regularizare sau dacă un contor vechi are o constantă de înmulțire.', faci: 'Caută pe factură cuvântul „regularizare” sau „constantă”.', cere: `Diferența dintre indexuri este ${nr(a)} kWh, iar consumul facturat este ${nr(f.consum)} kWh. Vă rog să îmi explicați diferența.` });
  } else adauga('index', NU, 'Consumul din contor', 'Nu am găsit ambele citiri ale contorului. Le poți completa mai jos.');
  if (f.citire === 'estimat') adauga('estimat', VER, 'Consumul este estimat', 'Contorul nu a fost citit pentru această factură. Furnizorul a folosit un consum aproximativ.', { normal: 'Este permis și frecvent. Diferența se corectează când contorul este citit.', faci: `Compară contorul de acasă cu ${f.indexNou != null ? `indexul ${nr(f.indexNou)} de pe factură` : 'indexul de pe factură'}. Dacă diferă mult, transmite indexul real.`, cere: 'Factura este emisă pe consum estimat. Vă rog să îmi spuneți când pot transmite indexul real și când se face regularizarea.' });
  if (x.contor && f.indexNou != null && x.contor < f.indexNou - 0.5)
    adauga('contor', VER, 'Contorul de acasă', `Contorul tău arată ${nr(x.contor)}, dar factura merge deja până la ${nr(f.indexNou)}.`, { dif: totalLuna && f.consum ? (f.indexNou - x.contor) * totalLuna / f.consum : 0, normal: 'Apare când consumul a fost estimat prea sus. Verifică și că ai citit numărul corect, fără zecimale.', faci: 'Fă o poză contorului și trimite indexul furnizorului.', cere: `Contorul meu arată ${nr(x.contor)}, iar factura folosește indexul ${nr(f.indexNou)}. Vă rog să verificați.` });

  // 4. consumul față de anul trecut
  const an = x.anTrecut || f.consumAnTrecut;
  if (an && f.consum && !(f.consum < 0)) {
    const p = Math.round((f.consum / an - 1) * 100), peZi = nz ? (f.consum - an) / nz : 0;
    if (p > 30 && (peZi > 1 || !nz)) adauga('consum', VER, 'Consumul față de anul trecut', `Ai consumat ${nr(f.consum)} kWh, cu ${p}% mai mult decât în aceeași perioadă a anului trecut (${nr(an)} kWh).`, { dif: totalLuna ? (f.consum - an) * totalLuna / f.consum : 0, normal: 'Încălzire electrică, un aparat nou, mai multe persoane în casă sau o perioadă mai lungă.', faci: 'Notează indexul contorului azi și peste 24 de ore. Diferența este consumul tău pe o zi.', cere: null });
    else adauga('consum', DA, 'Consumul față de anul trecut', `Ai consumat ${nr(f.consum)} kWh față de ${nr(an)} kWh anul trecut (${p > 0 ? '+' : ''}${p}%). Nu este o creștere neobișnuită.`);
  } else adauga('consum', NU, 'Consumul față de anul trecut', 'Nu știm cât ai consumat anul trecut. Poți completa mai jos.');

  // 5. prețul din contract
  const en = R.filter(r => r.tip === 'energie' && r.q), pE = en.length ? sum(en, r => r.q * r.p) / (sum(en, r => r.q) || 1) : null;
  const pF = totalLuna && f.consum > 0 ? totalLuna / f.consum : null;
  if (x.pretContract && !estimat) {
    const fin = x.felPret === 'final', a = fin ? pF : pE;
    if (a == null) adauga('contract', NU, 'Prețul din contract', 'Nu am găsit pe factură prețul pe care să îl comparăm.');
    else {
      const d = a - x.pretContract, ld = d * f.consum * (fin ? 1 : 1 + cota);
      if (Math.abs(d) <= (fin ? 0.015 : 0.0006)) adauga('contract', DA, 'Prețul din contract', `Prețul de pe factură (${pret(rot(a, 5))}) se potrivește cu cel din contract.`);
      else adauga('contract', VER, 'Prețul din contract', `Pe factură scrie ${pret(rot(a, 5))}. Tu ai introdus ${pret(x.pretContract)}. ${d > 0 ? 'În plus' : 'În minus'}: ${lei(Math.abs(ld))}, cu TVA.`, { dif: Math.abs(ld), normal: 'De exemplu, dacă oferta a expirat sau dacă ai primit o notificare de preț nou. Unele oferte includ și tariful de introducere în rețea.', faci: 'Caută în e-mail o notificare de la furnizor. Dacă nu o găsești, întreabă de când se aplică prețul nou.', cere: `Prețul de pe factură este ${pret(rot(a, 5))}, iar în contractul meu apare ${pret(x.pretContract)}. Vă rog să îmi spuneți de când se aplică prețul facturat și cum mi-a fost comunicat.` });
    }
  } else if (!estimat) adauga('contract', NU, 'Prețul din contract', pE ? `Pe factură, energia costă ${pret(rot(pE, 5))}, fără TVA. Scrie mai jos prețul din contract, ca să le comparăm.` : 'Scrie mai jos prețul din contract, ca să îl comparăm.');

  // 6. tarifele oficiale
  if (!estimat && R.length && f.deLa) {
    const bune = [], dif = [], fara = [];
    let zonaGasita = zona;
    for (const tip of TARIFATE) {
      const rs = R.filter(r => r.tip === tip && r.q && !r.dedus); if (!rs.length) continue;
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
      adauga('tarif', VER, `Tariful pentru ${d.nume}`, `Pe factură este ${pret(rot(d.p, 6))}. Valoarea cunoscută de noi pentru perioada ta este ${pret(d.v)}. Diferența: ${lei(l)}, cu TVA.`, { dif: l, normal: 'Lista noastră poate să nu aibă ultimul ordin ANRE, sau factura poate acoperi două perioade cu tarife diferite. Verifică și dacă zona de rețea este cea corectă.', faci: 'Cere furnizorului ordinul ANRE pe care l-a aplicat.', cere: `Tariful pentru ${d.nume} este ${pret(rot(d.p, 6))}. Vă rog să îmi indicați ordinul ANRE aplicat și perioada pentru care este valabil.` });
    }
    if (fara.length) adauga('tarifnu', NU, 'Tarife fără valoare de comparație', `Nu avem o valoare confirmată pentru perioada ta la: ${[...new Set(fara)].join(', ')}.`);
  } else if (!estimat) adauga('tarifnu', NU, 'Tarifele fixate de ANRE', 'Ne lipsesc perioada sau rândurile cu detalii.');

  // 7. rânduri repetate
  if (f.repetate?.length) for (const r of f.repetate) adauga('dublu', VER, `„${EXPLICATII[r.tip][0]}” apare de mai multe ori`, `Rândul de ${lei(r.v)} apare de mai multe ori, cu aceeași perioadă, cantitate și preț.`, { dif: Math.abs(r.v) * (1 + cota), normal: 'Poate fi doar repetat în rezumat sau poate reprezenta două perioade nemarcate.', faci: 'Întreabă furnizorul de ce apare de două ori.', cere: `Rândul „${r.nume}”, în valoare de ${lei(r.v)}, apare de mai multe ori. Vă rog să îmi explicați de ce.` });
  else if (R.length > 2 && !estimat) adauga('dublu', DA, 'Taxe repetate', 'Nu am găsit rânduri identice, facturate de două ori.');

  // 8. sume vechi, energie reactivă, contract
  const a = totalLuna != null ? rot(totalLuna + sold + (f.penalitati || 0) + (f.reducere || 0)) : null;
  if (f.totalPlata != null && a != null && Math.abs(f.totalPlata - a) > 0.06 && Math.abs(f.totalPlata - totalLuna - sold) > 0.06)
    adauga('plata', VER, 'Totalul de plată', `Costul lunii și sumele găsite de noi fac ${lei(a)}, dar totalul de plată este ${lei(f.totalPlata)}.`, { dif: Math.abs(f.totalPlata - a), citire: true, normal: 'De obicei este un sold, o reducere sau o plată în avans pe care nu am citit-o.', faci: 'Caută pe prima pagină „sold”, „restanțe” sau „credit”.', cere: `Vă rog să îmi explicați diferența dintre valoarea facturii curente (${lei(totalLuna)}) și totalul de plată (${lei(f.totalPlata)}).` });
  if (sold > 0) adauga('sold', VER, 'Sumă veche de plată', `Totalul include ${lei(sold)} din facturi mai vechi.`, { dif: sold, normal: 'Dacă ai plătit de curând, poate plata nu era înregistrată când s-a emis factura.', faci: 'Verifică plățile din aplicația băncii înainte să plătești din nou.', cere: `Pe factură apare un sold anterior de ${lei(sold)}. Vă rog să îmi trimiteți lista facturilor din care provine.` });
  const rea = R.filter(r => r.tip === 'reactiva' && Math.abs(r.v) > 0.01);
  if (rea.length) adauga('reactiva', VER, 'Energie reactivă', `Ai plătit ${lei(sum(rea))} pentru energie reactivă. La o locuință este neobișnuit.`, { dif: sum(rea) * (1 + cota), normal: 'Poate apărea la pompe, ateliere sau motoare mari.', faci: 'Întreabă furnizorul de ce se aplică la locul tău de consum.', cere: 'Pe factură apare energie reactivă. Vă rog să îmi explicați de ce se aplică la locul meu de consum.' });
  if (f.expira && f.emisa) { const r = zile(f.emisa, f.expira) - 1; if (r < 60 && r > -400) adauga('expira', VER, 'Contractul sau oferta', `Pe factură apare data de ${zi(f.expira)} ca termen al contractului sau ofertei.`, { normal: 'Este posibil să fi acceptat deja o prelungire.', faci: 'Verifică ce preț se aplică după această dată.', cere: `Vă rog să îmi spuneți ce preț se aplică după ${zi(f.expira)}.` }); }

  C.sort((p, q) => [VER, DA, NU].indexOf(p.stare) - [VER, DA, NU].indexOf(q.stare) || q.dif - p.dif);

  // împărțirea banilor
  const G = {}; R.forEach(r => { const g = EXPLICATII[r.tip][2]; G[g] = (G[g] || 0) + r.v; });
  if (tva && R.length) G.tva = tva;
  return { C, R, G, estimat, total, faraTva, bazaTva, tva, cota, totalLuna, sold, totalPlata, zile: nz, pE, pF, peZi: nz && f.consum ? f.consum / nz : null, leiZi: nz && totalLuna ? totalLuna / nz : null };
}

// De ce diferă două facturi: cât vine din consum și cât din preț.
export function compara(v, n) {
  if (![v, n].every(a => a.f.consum > 0 && a.r.totalLuna > 0)) return null;
  const p0 = v.r.totalLuna / v.f.consum, p1 = n.r.totalLuna / n.f.consum;
  return { dif: rot(n.r.totalLuna - v.r.totalLuna), consum: rot((n.f.consum - v.f.consum) * p0), pret: rot((p1 - p0) * n.f.consum), p0, p1,
    suprapus: v.f.panaLa && n.f.deLa && n.f.deLa <= v.f.panaLa && n.f.panaLa >= v.f.deLa };
}
