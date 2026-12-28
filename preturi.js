// „Ce plătești și de ce”: fiecare cost explicat, cine primește banii, ce vine din contract și ce se schimbă în 2027.
import { pachet } from './servicii.js';
import { TARIFE, ZONE, tarifePentru } from './tarife.js';
import { zi } from './reguli.js';

export const VERIFICAT = '28 decembrie 2026'; // data la care au fost verificate informațiile despre 2027
const ORD = { distributie: { deer: '74/2026', oltenia: '75/2026', delgaz: '76/2026', rer: '77/2026' }, transport: '78/2026', introducere: '78/2026', sistem: '60/2026', cogenerare: '72/2026', cfd: '80/2026' };
const ordin = (tip, zona) => { const o = tip === 'distributie' ? ORD.distributie[zona] : ORD[tip]; return o ? `Ordinul ANRE ${o}` : ''; };
const AN = ['2027-01-01', '2027-01-31'];

// [nume, ce este și de ce plătești, cine primește banii]
const COMUNE = {
  abonament: ['Abonament', 'O sumă fixă din contractul tău. O plătești chiar dacă nu consumi nimic în perioada aceasta.', 'furnizorul'],
  serviciu: ['Serviciu suplimentar', 'Un serviciu separat, cu preț fix, care nu depinde de cât consumi. Verifică în contract ce include și dacă îl mai vrei.', 'furnizorul'],
  penalitati: ['Penalități', 'Costul pentru facturi plătite după scadență. Crește cu fiecare zi de întârziere.', 'furnizorul'],
  reducere: ['Reducere', 'O sumă care se scade din factura ta.', ''],
  altceva: ['Alt cost', 'Nu am recunoscut acest rând. Întreabă furnizorul ce reprezintă.', ''],
};
const CE = {
  curent: { ...COMUNE,
    energie: ['Energia consumată', 'Curentul pe care l-ai folosit în casă: lumină, frigider, mașină de spălat și restul. Prețul este cel din contract. Diferă de la un furnizor la altul.', 'furnizorul cu care ai contract'],
    distributie: ['Distribuție', 'Drumul curentului prin zona ta, până în casă. Banii întrețin stâlpii, cablurile și contorul și plătesc reparațiile la pene. Prețul diferă de la o zonă a țării la alta.', 'distribuitorul din zona ta'],
    transport: ['Transport', 'Drumul lung al curentului, pe liniile de înaltă tensiune, de la centrale până aproape de orașul tău. Se numește și „extragere din rețea” (TL).', 'Transelectrica, compania care administrează liniile mari'],
    introducere: ['Introducerea în rețea', 'Taxa pentru ca centralele să trimită curentul în liniile mari. Unii furnizori o trec separat, alții o includ în prețul energiei. Se numește și TG.', 'Transelectrica, compania care administrează liniile mari'],
    sistem: ['Serviciul de sistem', 'În fiecare clipă, centralele trebuie să producă exact cât se consumă, altfel pot apărea pene. Banii plătesc centralele ținute pregătite, care pornesc sau se opresc ca să păstreze echilibrul.', 'Transelectrica, pentru centralele care țin echilibrul'],
    certificate: ['Certificate verzi', 'Legea îi obligă pe furnizori să susțină energia din vânt, soare, apă și biomasă. Ei cumpără „certificate” de la acești producători, iar costul ajunge pe factura ta, după consum.', 'producătorii de energie regenerabilă'],
    cogenerare: ['Cogenerare', 'Sprijin pentru centralele care produc curent și căldură în același timp și folosesc astfel mai puțin combustibil. O plătesc toți, chiar și cei fără căldură de la oraș.', 'centralele care primesc acest sprijin'],
    cfd: ['Contribuția CfD', 'CfD înseamnă „contracte pentru diferență”. Statul le garantează unor centrale noi, eoliene și solare, un preț. Când piața plătește mai puțin, diferența se acoperă și de aici. De obicei sunt câțiva bani.', 'fondul care susține centralele noi'],
    acciza: ['Acciză', 'O taxă pe consum, ca la benzină, dar mult mai mică. Se plătește pentru fiecare kWh.', 'bugetul de stat'],
    limitare: ['Plafonare prin lege', 'Statul a limitat prețul curentului pentru casnici. Aici se scade diferența dintre prețul din contract și prețul plafonat, deci suma este în favoarea ta.', ''],
    estimat: ['Sume estimate anterior', 'Pentru o parte din perioadă ai primit deja facturi, făcute pe un consum aproximativ. Acum se știe consumul real, așa că sumele vechi se scad, ca să nu plătești de două ori.', ''],
    reactiva: ['Energie reactivă', 'Apare la motoare și echipamente mari, care încarcă rețeaua fără să folosească tot curentul. La o locuință este neobișnuită, deci întreabă de ce o plătești.', 'distribuitorul, prin furnizor'],
    prosumator: ['Energie livrată în rețea', 'Curentul produs de panourile tale și trimis în rețea. Se scade din factură după reguli separate.', ''],
  },
  gaz: { ...COMUNE,
    gaz: ['Gazul consumat', 'Gazul ars la centrală, aragaz sau sobă. Prețul este cel din contract. Contorul arată metri cubi, dar plătești energia din ei, în kWh.', 'furnizorul cu care ai contract'],
    limitare: ['Reducerea OUG 12/2026', 'O lege care limitează prețul la gaze pentru casnici. Furnizorul compară prețul din contract cu unul calculat după o formulă, iar tu îl plătești pe cel mai mic. Diferența este scăzută aici, deci suma este în favoarea ta.', ''],
    distributie: ['Distribuție', 'Drumul gazului prin zona ta, până la contor. Banii întrețin conductele de pe stradă, contorul și intervențiile la defecte. Prețul diferă după zonă și după cât gaz consumi într-un an.', 'distribuitorul din zona ta'],
    transport: ['Transport', 'Drumul lung al gazului, prin conductele mari care traversează țara, până în zona ta.', 'Transgaz, compania care administrează conductele mari'],
    inmagazinare: ['Înmagazinare', 'Vara se consumă puțin gaz, iar iarna mult. Banii plătesc depozitele subterane în care se păstrează gaz pentru iarnă.', 'companiile care administrează depozitele'],
    acciza: ['Acciză', 'O taxă pe consum, ca la benzină, dar mult mai mică.', 'bugetul de stat'],
  },
  apa: { ...COMUNE,
    apa: ['Apa consumată', 'Apa care a trecut prin contorul tău. Prețul acoperă captarea, curățarea și pomparea ei până la tine.', 'operatorul de apă'],
    canalizare: ['Canalizare', 'Apa folosită pleacă la canal, este dusă la stația de epurare și curățată. De obicei plătești pentru aceiași metri cubi ca la apă.', 'operatorul de canalizare'],
    meteorica: ['Apă de ploaie', 'Ploaia de pe acoperiș și curte ajunge tot în canalizare. Cantitatea nu se măsoară, ci se calculează din suprafață și din cât a plouat.', 'operatorul de canalizare'],
    serviciu: ['Serviciu fix', 'O sumă fixă, pe care o plătești indiferent câtă apă consumi. Poate acoperi rețeaua, contorul și administrarea. Întreabă ce include, dacă în contract nu scrie clar.', 'firma care îți trimite factura'],
    penalitate: ['Penalități', 'Costul pentru facturi plătite după scadență.', 'operatorul de apă'],
    taxa: ['Taxă municipală', 'O taxă stabilită de primărie pentru apa uzată (TMAU). Operatorul doar o strânge, iar TVA nu se aplică la ea.', 'primăria'],
  },
};
// [ce include, ce nu include]; la energie și gaze, a doua listă se completează după rândurile de pe factură
const IN_COMUN = {
  abonament: ['de obicei, facturarea și administrarea contului tău', 'consumul'],
  serviciu: ['doar serviciul scris în contract', 'consumul'],
  penalitati: ['doar costul întârzierii', 'factura restantă, care rămâne de plată'],
};
const CONTINE = {
  curent: { ...IN_COMUN,
    energie: ['curentul cumpărat de furnizor, costurile lui (facturi, relații cu clienții) și câștigul lui', ''],
    distributie: ['cablurile și stâlpii din zonă, contorul și citirea lui, reparațiile și curentul pierdut pe aceste rețele', 'curentul consumat și liniile mari'],
    transport: ['liniile de înaltă tensiune, întreținerea lor și curentul pierdut pe drum', 'rețeaua de pe strada ta, plătită la distribuție'],
    introducere: ['folosirea liniilor mari de către centrale', 'drumul curentului până la tine'],
    sistem: ['centralele ținute în rezervă și reglarea rețelei', 'întreținerea liniilor'],
    certificate: ['partea ta din certificatele cumpărate de furnizor', 'curentul în sine, chiar dacă vine din surse verzi'],
    cogenerare: ['sprijinul pentru centralele care fac și curent, și căldură', 'căldura din apartament'],
    cfd: ['sprijinul pentru centralele noi, eoliene și solare', 'certificatele verzi, care sunt separate'],
    acciza: ['doar taxa către stat', 'TVA, care se adaugă și peste acciză'],
    reactiva: ['doar încărcarea suplimentară a rețelei', 'curentul consumat'],
  },
  gaz: { ...IN_COMUN,
    gaz: ['gazul cumpărat de furnizor, costurile lui (facturi, relații cu clienții) și câștigul lui', ''],
    limitare: ['diferența dintre prețul din contract și cel limitat prin lege', 'servicii suplimentare, care nu se reduc'],
    distributie: ['conductele de pe stradă, contorul și citirea lui, reparațiile și intervențiile', 'verificarea și revizia instalației din casă, pe care le plătești separat'],
    transport: ['conductele mari și întreținerea lor', 'conductele de pe strada ta, plătite la distribuție'],
    inmagazinare: ['păstrarea gazului în depozite', 'gazul în sine'],
    acciza: ['doar taxa către stat', 'TVA, care se adaugă și peste acciză'],
  },
  apa: { ...IN_COMUN,
    apa: ['captarea, curățarea și pomparea apei și întreținerea conductelor', 'canalizarea și încălzirea apei'],
    canalizare: ['țevile de canal și stația de epurare', 'apa consumată și apa de ploaie, dacă apare separat'],
    meteorica: ['preluarea apei de ploaie de pe suprafața ta', 'apa din contor'],
    serviciu: ['ce scrie în contract, de obicei rețeaua, contorul și administrarea', 'apa consumată'],
    penalitate: ['doar costul întârzierii', 'factura restantă, care rămâne de plată'],
  },
};
const lista = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} și ${a.at(-1)}` : a[0] || '');
const CONTRACT = ['energie', 'gaz', 'abonament', 'serviciu'], ALTELE = ['penalitati', 'penalitate', 'reducere', 'altceva', 'reactiva', 'prosumator', 'regularizare', 'estimat'];
const n = (x, z = 5) => x.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: z });
const n0 = x => x.toLocaleString('ro-RO', { maximumFractionDigits: 1 });
const nume = s => { const c = (s || '').replace(/[\s\-–*:]+$/, '').replace(/\s+perioada$/i, '').replace(/[\s\-–*:]+$/, ''); return c && `Pe factură scrie „${c}”.`; };

export function preturi(f, r) {
  if (!r.R.length) return null;
  const fel = f.fel || 'curent', um = fel === 'apa' ? 'm³' : 'kWh', q = f.consum, dic = CE[fel], viitor = !f.doarRegularizare && (!f.panaLa || f.panaLa < AN[0]);
  const poz = [], cost = r.costConsum ?? r.totalLuna, proc = v => (cost > 0 && v > 0 && v <= cost ? `${v / cost < 0.01 ? 'sub 1' : Math.round(v / cost * 100)}% din total` : '');
  // Factură mai veche de 2026: prețurile de atunci nu mai sunt cele de acum, deci comparăm decembrie 2026 cu ianuarie 2027.
  const veche = fel === 'curent' && f.panaLa && f.panaLa < '2026-01-01', acum = tip => { const T = tarifePentru(tip, '2026-12-01', '2026-12-31', zona).filter(t => !t.est); return T.length === 1 ? T[0].v[0] : null; };
  const mcub = p => (fel === 'gaz' && f.pcs ? `${n(p * f.pcs, 2)} lei/m³` : '');

  // la gaze, prețul din contract poate fi desfăcut în gaz + distribuție + transport
  let randuri = r.R;
  const cp = (f.compozitie || []).filter(c => c.tip !== 'total'), gz = r.R.filter(x => x.tip === 'gaz');
  if (fel === 'gaz' && gz.length === 1 && cp.length > 1 && new Set(cp.map(c => c.tip)).size === cp.length && Math.abs(cp.reduce((s, c) => s + c.p, 0) - gz[0].p) < 0.00006) {
    let rest = gz[0].v; const b = cp.map(c => { const v = Math.round(c.p * gz[0].q * 100) / 100; rest -= v; return { tip: c.tip, nume: c.nume, q: gz[0].q, p: c.p, v, um: 'kWh' }; });
    b.find(x => x.tip === 'gaz').v += Math.round(rest * 100) / 100; randuri = b.concat(r.R.filter(x => x !== gz[0]));
  }
  const grupe = {}; randuri.forEach((x, i) => { const k = ['serviciu', 'altceva', 'regularizare'].includes(x.tip) ? x.tip + i : x.tip; (grupe[k] ||= []).push(x); });

  let zona = f.zona; const pd = randuri.filter(x => x.tip === 'distributie' && x.p); if (!zona && fel === 'curent' && pd.length) { const g = new Set(TARIFE.filter(t => t.tip === 'distributie' && pd.every(o => t.v.some(v => Math.abs(v - o.p) < 0.0009))).map(t => t.zona)); if (g.size === 1) zona = [...g][0]; }
  let efect = 0, efectFact = 0, complet = false; // efectFact: față de prețurile de pe factura aceasta
  const are = new Set(randuri.map(x => x.tip)), SEP = fel === 'gaz' ? { distributie: 'distribuția', transport: 'transportul', inmagazinare: 'înmagazinarea', acciza: 'acciza' } : { introducere: 'introducerea în rețea', distributie: 'distribuția', transport: 'transportul', sistem: 'serviciul de sistem', certificate: 'certificatele verzi', cogenerare: 'cogenerarea', cfd: 'CfD', acciza: 'acciza' };
  const cotaRand = xs => { const c = [...new Set(xs.map(x => x.cota).filter(c => c != null))]; return c.length === 1 ? c[0] : c.length ? null : r.cota; };
  for (const xs of Object.values(grupe)) {
    const tip = xs[0].tip, v = Math.round(xs.reduce((s, x) => s + x.v, 0) * 100) / 100, peUm = xs.every(x => x.p != null && x.q && (x.um === um || (!x.um && !['abonament', 'reducere', 'penalitati'].includes(tip))));
    const o = { tip, suma: `${n(v, 2)} lei`, v, proc: proc(v), pret: '', calcul: '', nou: '', factura: xs[0].est ? '' : nume(xs[0].nume) };
    if (tip === 'regularizare') {
      const g = xs[0], d = g.ce && dic[g.ce]?.[0];
      o.nume = d ? `${d}: corecție` : 'Regularizare';
      o.ce = g.pVechi == null ? 'O corecție pentru o perioadă trecută. Apare când consumul sau prețul de atunci a fost provizoriu, iar acum se știe valoarea reală.'
        : `Când ai primit facturile vechi, prețul final nu era încă stabilit, așa că ai plătit unul provizoriu. Între timp a fost stabilit cel final, puțin mai ${g.v >= 0 ? 'mare. Aici plătești doar diferența' : 'mic. Aici primești diferența înapoi'}. Nu este o taxă nouă.`;
      if (g.pVechi != null) { o.pret = `${n(g.pVechi)} → ${n(g.pNou)} lei/kWh`; o.calcul = `${n0(g.qNou)} kWh × diferența de preț${g.interval ? `, pentru ${zi(g.interval[0])} – ${zi(g.interval[1])}` : ''}`; }
      o.cine = '';
    } else {
      const d = dic[tip] || COMUNE.altceva; [o.nume, o.ce, o.cine] = d;
      if (tip === 'serviciu' && fel === 'gaz') { o.nume = xs[0].nume; o.ce = 'Nu este gaz. Este un serviciu separat, cu preț fix, de exemplu pentru asistență sau verificări. Vezi în contract ce include și dacă îl mai vrei.'; }
      if (tip === 'limitare' && fel === 'gaz') { if (f.panaLa < '2026-04-01') [o.nume, o.ce] = GAZ_VECHI; o.extra = legeGaz(f.panaLa); }
      if (tip === 'energie' && /oug|plafon/i.test(xs[0].nume || '')) o.ce = OUG;
      if (/refactur/i.test(xs[0].nume || '')) o.ce += ' „Refacturare” înseamnă, de obicei, că firma cumpără apa de la alt operator și îți trece mai departe costul.';
      if (peUm) {
        const qs = xs.reduce((s, x) => s + x.q, 0), qb = q > 0 && fel !== 'apa' ? q : qs, p = xs.length === 1 && tip !== 'limitare' ? xs[0].p : xs.reduce((s, x) => s + x.q * x.p, 0) / qb;
        o.p = p; o.pret = `${n(p, tip === 'cfd' ? 6 : 5)} lei/${um}`; o.mc = mcub(p);
        o.calcul = xs.length === 1 ? `${fel === 'apa' ? xs[0].q.toLocaleString('ro-RO', { maximumFractionDigits: 3 }) : n0(xs[0].q)} ${um} × ${n(xs[0].p, tip === 'cfd' ? 6 : 5)} lei = ${n(v, 2)} lei` : `${n0(Math.abs(qb))} ${um} × ${n(p, tip === 'cfd' ? 6 : 5)} lei în medie (${xs.length} rânduri pe factură)`;
      } else if (tip === 'estimat') o.calcul = `sume deja facturate pentru ${n0(xs[0].kwh)} kWh${xs[0].interval ? `, din ${zi(xs[0].interval[0])} – ${zi(xs[0].interval[1])}` : ''}`;
      else if (xs[0].q > 1 && xs[0].p) o.calcul = `${n0(xs[0].q)} × ${n(xs[0].p)} lei`;
    }
    const ct = CONTINE[fel][tip];
    if (ct) {
      [o.include, o.nuInclude] = ct;
      if (tip === 'energie' || tip === 'gaz') {
        const sep = Object.keys(SEP).filter(t => are.has(t)).map(t => SEP[t]), lips = (fel === 'gaz' ? ['distributie', 'transport'] : ['introducere', 'distributie', 'transport']).filter(t => !are.has(t)).map(t => SEP[t]);
        o.nuInclude = sep.length ? `${lista([...sep, 'TVA'])}. Le vezi separat, mai jos.` : 'TVA';
        if (lips.length && !xs[0].est) o.include += `. Probabil și ${lista(lips)}, pentru că nu ${lips.length > 1 ? 'apar' : 'apare'} separat pe factură`;
      }
    }
    const sv = tip === 'serviciu' && pachet(xs[0].nume); if (sv) { o.nume = xs[0].nume; o.ce = sv.ce; o.include = sv.include; o.extra = sv.extra; o.link = sv.link; o.iesire = sv.iesire; }
    const cr = cotaRand(xs); if (tip !== 'regularizare' && cr) { const cu = Math.round(v * (1 + cr) * 100) / 100; o.cuTva = `${n(v, 2)} lei + TVA ${n0(cr * 100)}% (${n(cu - v, 2)} lei) = ${n(cu, 2)} lei`; }
    if (tip === 'limitare' && o.p < 0) { const a = n(-o.p); o.pret = `${a} lei/kWh mai puțin`; if (f.pcs) o.mc = `${n(-o.p * f.pcs, 2)} lei/m³ mai puțin`; o.calcul = `${n0(q)} kWh × ${a} lei${xs.length > 1 ? ', în medie' : ''}, scăzuți din factură`; }
    if (viitor && tip !== 'regularizare') {
      if (tip === 'energie' && veche) o.nou = 'depinde de contractul tău de acum. Prețul de pe factura aceasta este vechi.';
      else if (tip === 'limitare' && fel === 'curent') o.nou = 'nu se mai aplică. Plafonarea la curent s-a încheiat la 30 iunie 2025.';
      else if (tip === 'energie' || tip === 'gaz') o.nou = 'depinde de contract. Dacă prețul e fix, rămâne până la data scrisă acolo.';
      else if (['abonament', 'serviciu'].includes(tip)) o.nou = 'depinde de contract.';
      else if (tip === 'acciza') o.nou = 'ar trebui să rămână ca în 2026, după OUG 54/2026. Nu am găsit încă lista oficială.';
      else if (tip === 'limitare' && f.panaLa < '2026-04-01') o.nou = 'regula de atunci s-a încheiat la 31 martie 2026. Acum se aplică alta, până la 31 martie 2027.';
      else if (tip === 'limitare') o.nou = 'rămâne, până la 31 martie 2027. După aceea, prețul poate crește.';
      else if (fel === 'gaz' && ['distributie', 'transport', 'inmagazinare'].includes(tip)) o.nou = 'nicio schimbare anunțată.';
      else if (fel === 'apa' && ['apa', 'canalizare', 'meteorica'].includes(tip)) o.nou = 'depinde de localitate. Întreabă operatorul.';
      else if (fel === 'curent' && !ALTELE.includes(tip) && o.p != null) {
        const T = tarifePentru(tip, ...AN, zona), t = T.length === 1 ? T[0] : null, z = tip === 'cfd' ? 6 : 5, p0 = veche ? acum(tip) : o.p;
        if (t && !t.est && p0 != null) { const d = t.v[0] - p0; efect += d * q; efectFact += (t.v[0] - o.p) * q; o.p0 = p0; o.pNou = t.v[0]; o.dif = d * q; if (tip === 'distributie') complet = true; o.schimba = Math.abs(d) > 5e-7; o.nou = o.schimba ? `${d > 0 ? 'crește' : 'scade'} la ${n(t.v[0], z)} lei/kWh${veche ? `, de la ${n(p0, z)} lei/kWh în decembrie 2026` : ''}.` : 'rămâne la fel.'; }
        else if (t) o.nou = `circa ${n(t.v[0])} lei/kWh, valoare neconfirmată.`;
        else o.nou = tip === 'distributie' ? 'crește, diferit de la o zonă la alta.' : 'nu avem valoarea nouă.';
      }
    }
    poz.push(o);
  }
  if (r.tva) poz.push({ nuInclude: r.sold > 0 ? 'sumele vechi, la care TVA a fost deja calculată' : '', tip: 'tva', nume: 'TVA', suma: `${n(r.tva, 2)} lei`, v: r.tva, proc: proc(r.tva), pret: '', cine: 'bugetul de stat', factura: '',
    ce: `Taxa aplicată ${r.scutit ? 'la costurile de pe factură. La taxa municipală și la penalități nu se aplică' : fel === 'apa' ? 'la toate costurile de pe factură' : 'la toate costurile de pe factură, inclusiv la celelalte taxe'}.${r.cota == null ? ' Pe factura ta sunt mai multe cote, de aceea nu scriem un singur procent.' : ''}`, calcul: r.cota ? `${n0(r.cota * 100)}% din ${n(r.total - (r.scutit || 0), 2)} lei` : '',
    nou: viitor && fel === 'curent' ? `s-a propus reducerea la 11% până în martie. La ${VERIFICAT} nu era adoptată.` : '' });

  const ia = t => poz.filter(t).sort((a, b) => b.v - a.v), tot = r.pF;
  const grup = [
    ['Din contractul tău', 'Prețuri stabilite în contractul semnat cu furnizorul tău. Pentru alt preț, negociază cu furnizorul. Site-ul acesta doar explică factura: nu vinde oferte și nu schimbă contracte.', ia(o => CONTRACT.includes(o.tip)), 'ctr'],
    [fel === 'apa' ? 'Aprobate local' : 'Fixate de stat', fel === 'apa' ? 'Prețuri aprobate pentru localitatea ta. Nu le negociezi tu.' : 'Le plătește toată lumea, după consum. Nu le negociezi tu, dar scad dacă folosești mai puțin.', ia(o => !CONTRACT.includes(o.tip) && !ALTELE.includes(o.tip) && o.tip !== 'tva'), ''],
    ['Corecții și alte sume', 'Nu apar pe fiecare factură.', ia(o => ALTELE.includes(o.tip)), ''],
    ['Taxa de la final', 'Se adaugă peste toate costurile de mai sus.', ia(o => o.tip === 'tva'), ''],
  ].filter(g => g[2].length);
  const faraT = x => (r.cota && !r.scutit ? `${n(x / (1 + r.cota), 2)} lei fără TVA` : '');
  const mari = f.doarRegularizare ? [
    ['Consum nou', '0 kWh', 'Aici nu plătești curent consumat.'], ['Factura aceasta', `${n(r.totalLuna, 2)} lei`, `corecție pentru ${zi(f.deLa)} – ${zi(f.panaLa)}, cu TVA`], r.sold > 0 ? ['Facturi mai vechi', `${n(r.sold, 2)} lei`, 'De verificat dacă sunt plătite.'] : null]
    : q > 0 ? [
      ['Ai consumat', fel === 'gaz' && f.mc ? `${n0(f.mc)} m³` : `${n0(q)} ${um}`, fel === 'gaz' && f.mc ? 'Atât arată contorul.' : fel === 'apa' ? '1 m³ = 1.000 de litri.' : '1 kWh = un aparat de 1.000 W pornit o oră.'],
      fel === 'gaz' && f.mc ? ['Adică', `${n0(q)} kWh`, 'Energia din gaz. Pe aceasta o plătești.'] : null,
      tot && fel === 'gaz' && f.pcs ? ['1 m³ te costă', `${n(tot * f.pcs, 2)} lei`, 'cu TVA', faraT(tot * f.pcs)] : null,
      tot ? [`1 ${um} te costă`, `${n(tot, 2)} lei`, fel === 'gaz' ? 'cu TVA' : 'cu toate costurile și TVA', faraT(tot)] : null] : [];
  // la curent: ce crește, ce scade și ce rămâne din 1 ianuarie 2027
  let anNou = null;
  const inclusa = !are.has('distributie'); // rețeaua este inclusă în prețul energiei
  if (viitor && fel === 'curent' && q > 0 && (!inclusa || (are.has('energie') && !f.facturatAnterior))) {
    const z = o => (o.tip === 'cfd' ? 6 : 5), b = x => (Math.abs(x) < 0.005 ? 'sub 1 ban' : `${x > 0 ? '+' : '−'}${n(Math.abs(x), 2)} lei`), g = (t, l) => ({ t, l });
    // Peste tot comparăm prețul de pe factura aceasta cu cel din 2027.
    const rd2 = x => Math.round(x * 100) / 100, st = poz.filter(o => o.pNou != null).map(o => ({ ...o, d: (o.pNou - o.p) * q, sch: Math.abs(o.pNou - o.p) > 5e-7 })), rand = o => [o.nume, `${n(o.p, z(o))} → ${n(o.pNou, z(o))} lei/kWh`, b(o.d), ordin(o.tip, zona)];
    const sus = st.filter(o => o.sch && o.d > 0).sort((x, y) => y.d - x.d).map(rand), jos = st.filter(o => o.sch && o.d < 0).sort((x, y) => x.d - y.d).map(rand), fix = st.filter(o => !o.sch).map(o => [o.nume, `Rămâne ${n(o.p, z(o))} lei/kWh.`, '', ordin(o.tip, zona)]);
    if (inclusa) sus.unshift(['Distribuție și transport', 'Pe factura ta sunt incluse în prețul energiei. Statul le-a scumpit, deci pot urca și prețul tău.', '']);
    else if (!complet) sus.unshift(['Distribuție', veche ? 'A crescut de la data facturii, diferit de la o zonă la alta. Pe factura aceasta nu am putut stabili zona.' : 'Crește cu 7% până la 13%, după zona ta. Pe factura aceasta nu am putut stabili zona.', '']);
    // Fără prețul scris de om nu calculăm un total: prețul energiei din 2027 nu este cunoscut.
    const pers = f.meu27 ? personal27(f, r, zona, are, complet) : null, enAcum = poz.find(o => o.tip === 'energie');
    // plafonarea la curent s-a încheiat, deci reducerea de pe factura veche nu mai există
    const plaf = -rd2(r.R.filter(x => x.tip === 'limitare').reduce((a, x) => a + x.v, 0)), ascuns = r.R.some(x => x.tip === 'energie' && /oug|plafon/i.test(x.nume || ''));
    if (plaf > 0) sus.unshift(['Plafonarea s-a încheiat', pers && !pers.energie ? 'Pe factura ta, statul limita prețul. Regula s-a oprit la 30 iunie 2025.' : 'Pe factura ta, statul limita prețul și scădea această sumă. Regula s-a oprit la 30 iunie 2025.', pers && !pers.energie ? '' : b(plaf)]);
    const vechiTva = r.cota && r.cota !== 0.21 ? n0(r.cota * 100) : '', plus = efectFact + Math.max(plaf, 0);
    const propus = `S-a propus reducerea la 11% până în martie, dar la ${VERIFICAT} nu era adoptată.`;
    sus.push(['TVA', vechiTva ? `Pe factura ta era ${vechiTva}%. Din 1 august 2025 este 21%, la toate costurile, inclusiv la energie. ${propus}` : `Procentul rămâne 21%. Suma de aici este TVA pentru toate tarifele schimbate, și cele care cresc, și cele care scad. ${propus}`, !vechiTva && complet && plus > 0 ? b(plus * 0.21) : '']);
    const nesigur = [];
    if (enAcum && pers?.energie) {
      const pe = pers.energie, ca = pers.mod === 'final' ? 'circa ' : '', dE = (pe - (enAcum.p ?? pe)) * q;
      enAcum.nou = `${ca}${n(pe)} lei/kWh, după prețul scris de tine.`; enAcum.schimba = true;
      (dE >= 0 ? sus : jos).unshift(['Energia, la prețul tău', enAcum.p != null ? `${n(enAcum.p)} → ${ca}${n(pe)} lei/kWh` : `${ca}${n(pe)} lei/kWh`, enAcum.p != null ? b(dE) : '']);
    } else if (enAcum && !pers) nesigur.push(['Prețul energiei', ascuns ? 'Pe factura ta era plafonat prin lege. Plafonarea s-a încheiat, deci acum plătești prețul din contract, care poate fi mai mare.' : veche ? 'Pe factura ta este cel de atunci. Între timp, contractul poate avea alt preț. Verifică o factură nouă.' : 'Îl stabilește furnizorul, nu statul. Dacă ai preț fix, nu se schimbă până la data din contract.' + (f.universal === 'nu' ? '' : `${f.universal === 'da' ? ' Tu ești' : ' Dacă ești'} în serviciul universal, ${f.universal === 'da' ? 'deci ' : ''}citește notificarea primită: mai mulți furnizori au anunțat prețuri mai mari.`), '']);
    if (poz.some(o => o.tip === 'certificate')) nesigur.push(['Certificate verzi', 'Ar trebui să rămână aproape la fel, circa 0,0755 lei/kWh.', '']);
    if (poz.some(o => o.tip === 'acciza')) nesigur.push(['Acciză', 'Ar trebui să rămână ca în 2026, adică 0,00768 lei/kWh, după OUG 54/2026. Nu am găsit încă lista oficială a Ministerului Finanțelor.', '']);
    const LUNA = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'], cand = f.panaLa ? `${LUNA[+f.panaLa.slice(5, 7) - 1]} ${f.panaLa.slice(0, 4)}` : '';
    anNou = { motive: [plaf > 0 || ascuns ? 's-a încheiat plafonarea prin care statul limita prețul' : '', efectFact > 0 ? 's-au scumpit tarifele fixate de stat' : '', vechiTva ? `TVA a crescut de la ${vechiTva}% la 21%` : ''].filter(Boolean), cand,
      grupe: [g(veche ? 'S-a scumpit' : 'Crește', sus), g(veche ? 'S-a ieftinit' : 'Scade', jos), g('Rămâne la fel', fix), g('Depinde sau nu este sigur', nesigur)].filter(x => x.l.length), veche, consum: n0(q), pers, zona: complet, numeZona: complet ? ZONE[zona] : '', abonament: are.has('abonament') };
  }
  return { mari: mari.filter(Boolean), grup, anNou,
    nota: `Sumele de la fiecare cost sunt fără TVA. TVA apare separat, la final.${viitor && fel === 'gaz' ? ` La gaze nu era anunțată o scumpire generală de la 1 ianuarie, la ${VERIFICAT}.` : ''}` };
}

// Cât ar costa aceeași factură în 2027, la prețul scris de om. f.meu27 = { mod: 'final' | 'energie', pret, ab }
function personal27(f, r, zona, are, complet) {
  const { mod, ab = 0, cuTG } = f.meu27, q = f.consum, TVA27 = 0.21, rot2 = x => Math.round(x * 100) / 100, t27 = t => tarifePentru(t, ...AN, zona)[0].v[0];
  // Prețul scris cu TG inclus are, în ofertele de acum, TG din 2026. Îl scoatem și adăugăm mereu TG din 2027.
  const TG = t27('introducere'), TG26 = tarifePentru('introducere', '2026-12-01', '2026-12-31')[0].v[0], pret = mod === 'energie' && cuTG ? f.meu27.pret - TG26 : f.meu27.pret;
  const reg = complet ? TG + ['distributie', 'transport', 'sistem', 'certificate', 'cogenerare', 'cfd', 'acciza'].reduce((s, t) => s + t27(t), 0) : null;
  if (mod === 'energie' && reg == null) return null;
  // Un preț final primit înainte de aprobarea tarifelor din 2027 le conține pe cele din 2026. Le schimbăm cu cele noi.
  const reg26 = complet ? ['introducere', 'distributie', 'transport', 'sistem', 'certificate', 'cogenerare', 'cfd', 'acciza'].reduce((s, t) => s + tarifePentru(t, '2026-12-01', '2026-12-31', zona)[0].v[0], 0) : null, vechi = mod === 'final' && f.meu27.vechi && reg != null;
  const fin = mod === 'energie' ? (pret + reg) * (1 + TVA27) : vechi ? pret + (reg - reg26) * (1 + TVA27) : pret, fara = mod === 'energie' ? pret : reg != null ? fin / (1 + TVA27) - reg : null;
  // dacă factura nu arată TG separat, el este în prețul energiei, deci comparăm cu tot cu TG
  const energie = fara == null ? null : Math.round((fara + (are.has('introducere') ? 0 : TG)) * 1e5) / 1e5;
  const luni = f.deLa && f.panaLa ? Math.max(1, Math.round(((Date.parse(f.panaLa) - Date.parse(f.deLa)) / 864e5 + 1) / 30.4)) : 1, total = rot2(q * fin + ab * luni);
  // costul de acum, fără servicii separate și corecții, ca să comparăm același lucru
  const alt = r.R.filter(x => x.tip === 'serviciu' || (ALTELE.includes(x.tip) && x.tip !== 'estimat')), poate = r.pF > 0 && r.cota != null && !f.facturatAnterior;
  const acum = poate ? rot2(r.pF * q - alt.reduce((s, x) => s + x.v, 0) * (1 + r.cota)) : null;
  // Prețul pe kWh, pe bucăți: acum și în 2027, fără TVA
  let parti = null;
  if (energie > 0.05) {
    const RETEA = ['distributie', 'transport', 'sistem'], TAXE = ['certificate', 'cogenerare', 'cfd', 'acciza'], tg = are.has('introducere'), pe = T => r.R.filter(x => T.includes(x.tip)).reduce((s, x) => s + x.v, 0) / q, s27 = T => T.reduce((s, t) => s + t27(t), 0);
    const A = [pe(['energie', 'limitare']), pe([...RETEA, 'introducere']), pe(TAXE), pe(['abonament'])], N = [energie, s27(RETEA) + (tg ? TG : 0), s27(TAXE), ab * luni / (1 + TVA27) / q], sa = A.reduce((s, x) => s + x, 0), sn = N.reduce((s, x) => s + x, 0);
    // coloana „acum” apare doar dacă bucățile dau exact prețul de pe factură
    const bun = acum > 0 && Math.abs(sa * (1 + r.cota) * q - acum) < 0.02 * acum;
    parti = { tg, acum: bun ? [...A, sa, sa * r.cota, sa * (1 + r.cota)] : null, nou: [...N, sn, sn * TVA27, sn * (1 + TVA27)] };
  }
  return { mod, vechi, pret, ab, luni, parti, fin: total / q, energie: energie > 0.05 ? energie : null, total, acum: acum > 0 ? acum : null, faraAltele: alt.length > 0 };
}

// Legile care au limitat prețul gazelor pentru casnici, după perioada facturii.
const legeGaz = d => !d ? undefined : d >= '2026-04-01' ? [
  ['Legea', 'OUG 12/2026, pentru gazul consumat între 1 aprilie 2026 și 31 martie 2027. A înlocuit OUG 6/2025.'],
  ['Prețul legal', 'Nu este o sumă fixă. Furnizorul adună cumpărarea gazului, costul lui de furnizare, distribuția, transportul și taxele. Tu plătești acest preț doar dacă este mai mic decât cel din contract.'],
  ['Ce faci tu', 'Nimic. Reducerea se aplică automat, fără cerere.'],
] : [
  ['Legea', d >= '2025-04-01' ? 'OUG 6/2025, pentru gazul consumat între 1 aprilie 2025 și 31 martie 2026.' : 'OUG 27/2022, cu modificările de după. Din 1 aprilie 2025 a fost înlocuită de OUG 6/2025.'],
  ['Prețul legal', 'Cel mult 0,31 lei/kWh, cu TVA, pentru casnici.'],
];
const GAZ_VECHI = ['Plafonare prin lege', 'Statul a limitat prețul gazelor pentru casnici. Aici se scade diferența dintre prețul din contract și prețul plafonat, deci suma este în favoarea ta.'];
const OUG = 'Curentul pe care l-ai folosit în casă. Prețul de pe rândul acesta a fost plafonat prin lege (OUG 27/2022), deci poate fi mai mic decât cel din contract. Plafonarea s-a încheiat la 30 iunie 2025.';

// Explicația pentru un rând din tabelul de calcul.
export function detaliu(f, a) {
  if (a.tip === 'regularizare') return 'O corecție pentru o perioadă trecută: diferența dintre prețul provizoriu plătit atunci și prețul final.';
  const fel = f.fel || 'curent', d = (CE[fel][a.tip] || COMUNE.altceva)[1];
  if (a.tip === 'limitare' && fel === 'gaz' && f.panaLa < '2026-04-01') return GAZ_VECHI[1];
  if (a.tip === 'energie' && /oug/i.test(a.nume || '')) return OUG;
  if (a.tip === 'penalitati' && a.cota === 0) return CE[fel].penalitati[1] + ' La ele nu se aplică TVA.';
  if (a.tip === 'serviciu' && pachet(a.nume)) return `${pachet(a.nume).ce} Vezi mai sus ce include.`;
  if (a.tip === 'serviciu' && fel === 'gaz') return 'Nu este gaz. Este un serviciu separat, cu preț fix, de exemplu pentru asistență sau verificări.';
  if (a.tip === 'gaz' && (f.compozitie || []).filter(c => c.tip !== 'total').length > 1) return `${d} Pe acest rând, prețul include și distribuția și transportul.`;
  return d + (/refactur/i.test(a.nume || '') ? ' „Refacturare” înseamnă, de obicei, că firma cumpără apa de la alt operator și îți trece mai departe costul.' : '');
}
