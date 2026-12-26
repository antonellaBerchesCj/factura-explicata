// Note de plată de la asociația de proprietari (de exemplu E-BLOC). Reguli fixe, fără AI, fără rețea.
import { randuri, variante, cheie, fara, rot, bani as sume } from './cititor.js';
import { lei, nr } from './reguli.js';

const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const RE_L = LUNI.join('|'), dd = (a, l, z) => `${a}-${String(l).padStart(2, '0')}-${String(z).padStart(2, '0')}`;
const dataText = s => { const t = fara(s), m = t.match(new RegExp(`(\\d{1,2})\\s+(${RE_L})\\s+(20\\d\\d)`)), n = t.match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)/); return m ? dd(m[3], LUNI.indexOf(m[2]) + 1, m[1]) : n ? dd(n[3], n[2], n[1]) : undefined; };
const UM = { pers: 'pers', persoane: 'pers', persoana: 'pers', mc: 'm³', m3: 'm³', cota: 'cota', cpi: 'cota', ap: 'ap', apart: 'ap', apartament: 'ap', gcal: 'Gcal', kwh: 'kWh', mp: 'mp', buc: 'buc' };

// tip: [nume, ce este și de ce plătești, la cine ajung banii, grupa din bara de sus]
export const EXPLICATII_BLOC = {
  apa: ['Apă rece', 'Apa trecută prin contoarele tale din apartament. Asociația plătește factura mare a blocului și îți trece partea ta.', 'operatorul de apă, prin asociație', 'b_apa'],
  apacalda: ['Apă caldă', 'Apa caldă trecută prin contoarele tale. Costă mai mult decât cea rece, pentru că plătești și încălzirea ei.', 'furnizorul de apă caldă, prin asociație', 'b_apa'],
  corectie: ['Corecție la apă', 'Contorul mare al blocului și contoarele din apartamente nu arată niciodată exact la fel. Diferența se împarte între locatari.', '', 'b_apa'],
  canal: ['Canalizare', 'Apa folosită pleacă la canal și este curățată la stația de epurare. Se calculează din apa consumată.', 'operatorul de canalizare, prin asociație', 'b_apa'],
  meteo: ['Apă de ploaie', 'Ploaia de pe bloc și din curte ajunge tot în canalizare. Costul blocului se împarte între apartamente.', 'operatorul de canalizare, prin asociație', 'b_apa'],
  caldura: ['Căldură', 'Încălzirea apartamentului și, uneori, o parte din încălzirea spațiilor comune.', 'furnizorul de căldură, prin asociație', 'b_util'],
  gaz: ['Gaz', 'Gazul folosit în comun, împărțit între apartamente.', 'furnizorul de gaze, prin asociație', 'b_util'],
  curent: ['Curentul din spațiile comune', 'Lumina de pe scară, interfonul, liftul sau pompele. Nu este curentul din apartamentul tău, pe acela îl plătești separat.', 'furnizorul de curent al blocului', 'b_util'],
  lift: ['Lift', 'Întreținerea, verificările și reparațiile liftului.', 'firma care întreține liftul', 'b_admin'],
  salubritate: ['Salubritate (gunoi)', 'Ridicarea și transportul gunoiului. Suma crește cu fiecare persoană declarată în apartament.', 'firma de salubritate', 'b_gunoi'],
  administrare: ['Administrare', 'Munca administratorului: citește contoarele, calculează lista de plată și plătește facturile blocului.', 'administratorul sau firma de administrare', 'b_admin'],
  curatenie: ['Curățenie', 'Curățenia pe scară și în spațiile comune.', 'firma sau persoana care face curățenie', 'b_admin'],
  presedinte: ['Indemnizația președintelui', 'Plata pentru președintele asociației, care reprezintă blocul și semnează contractele. Suma se aprobă în adunarea generală.', 'președintele asociației, plus taxele aferente', 'b_admin'],
  cenzor: ['Cenzor', 'Plata celui care verifică dacă banii blocului sunt cheltuiți și înregistrați corect.', 'cenzorul sau firma de cenzorat', 'b_admin'],
  comisionplata: ['Comisioane de plată', 'Cât costă încasarea și mutarea banilor prin platforma de plată sau bancă. Depinde de felul în care ai plătit.', 'platforma de plată sau banca', 'b_comision'],
  comision: ['Comision fără explicație', 'Pe notă scrie doar „Comision”. Poate fi un comision bancar al asociației, dar nu se vede pentru ce. Întreabă administratorul.', '', 'b_comision'],
  reparatii: ['Fond de reparații', 'Bani strânși din timp pentru lucrări mari: acoperiș, țevi, fațadă. Nu este o cheltuială a lunii, ci o rezervă a blocului.', 'contul asociației', 'b_fond'],
  rulment: ['Fond de rulment', 'O rezervă din care asociația plătește facturile până strânge banii de la locatari. De obicei se plătește o singură dată.', 'contul asociației', 'b_fond'],
  penalizari: ['Penalizări', 'Costul pentru întreținerea plătită cu întârziere.', 'asociația', 'b_altele'],
  restanta: ['Restanță', 'Bani rămași de plată din lunile trecute.', 'asociația', 'b_altele'],
  altceva: ['Alt cost al blocului', 'Nu avem o explicație pregătită pentru acest rând. Întreabă administratorul ce acoperă.', '', 'b_altele'],
};
export const GRUPE_BLOC = { b_apa: 'Apă și canal', b_gunoi: 'Salubritate', b_util: 'Curent, căldură, gaz', b_admin: 'Administrare și curățenie', b_fond: 'Fonduri ale blocului', b_comision: 'Comisioane', b_altele: 'Alte costuri' };
export const CE_GRUPE_BLOC = { b_apa: 'inclusiv apa de ploaie', b_gunoi: 'după numărul de persoane', b_util: 'consumul blocului, partea ta', b_admin: 'oamenii care se ocupă de bloc', b_fond: 'rezerve pentru lucrări', b_comision: 'pentru plăți și încasări', b_altele: '' };

const CONTINE = {
  apa: ['apa trecută prin contoarele din apartament', 'canalizarea și încălzirea apei'], apacalda: ['apa și încălzirea ei', 'canalizarea'], corectie: ['partea ta din diferența dintre contorul blocului și apartamente', 'consumul tău, trecut separat'],
  canal: ['preluarea și curățarea apei folosite', 'apa în sine și apa de ploaie'], meteo: ['partea ta din apa de ploaie a blocului', 'apa folosită în casă'], caldura: ['căldura livrată de furnizor', 'reparațiile la instalația blocului'], gaz: ['partea ta din gazul blocului', 'gazul pe care îl plătești direct furnizorului'],
  curent: ['curentul pentru scară, interfon și alte instalații comune', 'curentul din apartament'], lift: ['întreținerea și verificarea liftului', 'curentul consumat de lift'], salubritate: ['ridicarea și transportul gunoiului', 'curățenia pe scară'],
  administrare: ['calculul listei de plată, plata facturilor și actele blocului', 'curățenia, cenzorul și reparațiile'], curatenie: ['curățenia pe scară și în spațiile comune', 'ridicarea gunoiului'], presedinte: ['plata președintelui', 'administratorul și cenzorul, plătiți separat'], cenzor: ['verificarea actelor și a banilor', 'administrarea de zi cu zi'],
  comisionplata: ['taxa platformei sau a băncii', 'cheltuielile blocului'], reparatii: ['economii pentru lucrări viitoare', 'facturile lunii'], rulment: ['rezerva pentru plata facturilor la timp', 'reparațiile'], penalizari: ['doar costul întârzierii', 'suma restantă'], restanta: ['bani neplătiți din lunile trecute', 'costurile lunii acesteia'],
};
const tipBloc = (k, s, um) =>
  /penaliz|penalit|majorar/.test(k) ? 'penalizari' : /restant/.test(k) ? 'restanta' : /rulment/.test(k) ? 'rulment' : /reparati|foddereparatii/.test(k) ? 'reparatii'
  : /meteo|pluvial/.test(k) ? 'meteo' : /corecti|diferent|pierder/.test(k) ? 'corectie' : /comision/.test(k) ? (/plata|transfer|incasar|bancar/.test(k) ? 'comisionplata' : 'comision')
  : /cenzor/.test(k) ? 'cenzor' : /president|presedinte/.test(k) ? 'presedinte' : /administr/.test(k) ? 'administrare' : /curaten/.test(k) ? 'curatenie' : /salubri|gunoi|deseu/.test(k) || (/menajer/.test(k) && !/apa|canal|^acm?/.test(k)) ? 'salubritate'
  : /lift|ascensor/.test(k) ? 'lift' : /canal/.test(k) ? 'canal' : /caldura|incalzire/.test(k) || um === 'Gcal' ? 'caldura' : /apacalda/.test(k) || (um === 'm³' && /^acm?/.test(k)) || (um === 'm³' && /apacalda/.test(s)) ? 'apacalda'
  : /aparece/.test(k) || (um === 'm³' && /^ar/.test(k)) || (um === 'm³' && /apa/.test(s)) ? 'apa' : /gaz/.test(k) ? 'gaz' : /energie|curent|iluminat/.test(k) ? 'curent' : 'altceva';

export function citesteBloc(pagini) {
  const L = randuri(pagini), tot = L.map(r => r.k).join('|'), f = { fel: 'bloc', randuri: [], furnizor: 'Asociația de proprietari' };
  if (!/notadeplata|listadeplata|notadeintretinere/.test(tot) || !/asociati/.test(tot)) return f;
  let sectiune = '';
  for (const r of L) {
    const iu = r.cel.findIndex((c, i) => i > 0 && UM[cheie(c.t)]);
    if (iu < 1) { if (r.cel.length === 1 && r.t.length < 45 && r.t === r.t.toUpperCase() && !/\d/.test(r.t)) sectiune = r.k; continue; }
    const v = r.cel.slice(iu + 1).map(c => variante(c.t.replace(/(\d)\s+(?=\d{3}\b)/g, '$1'))[0]).filter(x => x && isFinite(x.n) && /\d/.test(x.tok));
    if (v.length < 3) continue;
    const [q, p, val] = v.slice(-3).map(x => x.n), c = r.cel[iu - 1].t, um = UM[cheie(r.cel[iu].t)], num = c.replace(/\s*\(\s*index.*$/i, '').replace(/^\d{1,2}[.\s]\s*/, '').trim();
    const ix = fara(c).match(/index nou:?\s*([\d .]+(?:,\d+)?)\s*-\s*index vechi:?\s*([\d .]+(?:,\d+)?)/), nm = s => +s.replace(/[ .]/g, '').replace(',', '.');
    f.randuri.push({ tip: tipBloc(cheie(num), sectiune, um), nume: num, sectiune, q, p, v: val, um, ...(ix ? { indexNou: nm(ix[1]), indexVechi: nm(ix[2]) } : {}) });
  }
  f.eBloc = f.randuri.length >= 3; if (!f.eBloc) return f;
  const lin = re => L.find(r => re.test(r.k)), tl = lin(/totaldeplata|totalgeneral/), sc = lin(/scaden/), em = L.find(r => /^data/.test(r.k) && !/scaden/.test(r.k) && dataText(r.t)), ln = lin(/(nota|lista)deplata.*luna/);
  if (tl) f.totalPlata = f.totalLuna = sume(tl.t).at(-1);
  if (sc) f.scadenta = dataText(sc.t); if (em) f.emisa = dataText(em.t);
  const m = ln && fara(ln.t).match(new RegExp(`(${RE_L})\\s+(20\\d\\d)`)); if (m) { const l = LUNI.indexOf(m[1]) + 1; f.deLa = dd(m[2], l, 1); f.panaLa = dd(m[2], l, new Date(+m[2], l, 0).getDate()); f.luna = `${m[1]} ${m[2]}`; }
  const vol = t => rot(f.randuri.filter(r => r.tip === t && r.um === 'm³').reduce((s, r) => s + r.q, 0), 3);
  f.apaContor = vol('apa') + vol('apacalda'); f.corectie = vol('corectie'); f.apaPlatita = rot(f.apaContor + f.corectie, 3);
  f.persoane = f.randuri.find(r => r.um === 'pers')?.q; f.cota = f.randuri.find(r => r.um === 'cota')?.q;
  return f;
}

// Ce înseamnă numele scurt de pe nota de plată: „AR baie” = apă rece, contorul din baie.
const LOC = [[/bucatari/, 'din bucătărie'], [/baiemare/, 'din baia mare'], [/baiemica/, 'din baia mică'], [/baie/, 'din baie'], [/wc|toalet/, 'din toaletă'], [/hol/, 'din hol'], [/camar/, 'din cămară'], [/balcon/, 'de pe balcon']];
export function inseamna(x) {
  const k = cheie(x.nume || '');
  if (x.tip === 'apa' || x.tip === 'apacalda') {
    const fel = x.tip === 'apa' ? 'apă rece' : 'apă caldă', rest = k.replace(/^(aparece|apacalda|acm|ac|ar|apa)(menajera)?/, ''), loc = LOC.find(([r]) => r.test(rest));
    return loc ? `${fel}, contorul ${loc[1]}` : /^\d{1,2}$/.test(rest) ? `${fel}, contorul ${rest}` : /^a[rc]m?(?!a)/.test(k) ? `${fel}${rest ? ', de la un contor din apartament' : ''}` : '';
  }
  if (x.tip === 'canal') return /cald/.test(k) ? 'canalizarea pentru apa caldă folosită' : /rece/.test(k) ? 'canalizarea pentru apa rece folosită' : '';
  if (x.tip === 'meteo') return 'apa de ploaie care ajunge în canalizare';
  if (x.tip === 'corectie') return `partea ta din diferența dintre contorul blocului și contoarele din apartamente${/rece/.test(k) ? ', la apa rece' : /cald/.test(k) ? ', la apa caldă' : ''}`;
  if (x.tip === 'curent') return 'curentul din spațiile comune, nu cel din apartament';
  if (x.tip === 'comisionplata') return /transfer/.test(k) ? 'taxa pentru mutarea banilor încasați în contul asociației' : /factur/.test(k) ? 'taxa pentru plata facturilor' : /din\d/.test(k) ? 'taxa pentru plata făcută la data scrisă' : 'taxa pentru o plată sau o încasare';
  if (x.tip === 'comision') return 'nu scrie pentru ce este, întreabă administratorul';
  return '';
}

export function analizeazaBloc(f) {
  const C = [], DA = 'ok', VER = 'verifica', NU = 'nu', R = f.randuri, S = a => rot(a.reduce((s, r) => s + r.v, 0)), de = t => R.filter(r => r.tip === t);
  const adauga = (id, stare, titlu, text, o = {}) => C.push({ id, stare, titlu, text, dif: 0, ...o });
  const total = S(R), T = f.totalPlata ?? total, d = rot(T - total);

  const rele = R.filter(r => Math.abs(r.q * r.p - r.v) > 0.0151 + Math.abs(r.q) * 0.00005);
  if (!rele.length) adauga('rand', DA, 'Calculul pe fiecare rând', `Am refăcut înmulțirea la toate cele ${R.length} ${R.length % 100 > 19 ? 'de ' : ''}rânduri și se potrivește.`);
  else rele.forEach(r => adauga('rand', VER, `Calculul la „${r.nume}”`, `${nr(r.q, 3)} × ${nr(r.p, 4)} fac ${lei(rot(r.q * r.p))}, dar pe notă scrie ${lei(r.v)}.`, { dif: Math.abs(r.v - r.q * r.p), normal: 'Prețul de pe notă poate fi rotunjit.', faci: 'Cere administratorului calculul acestui rând.' }));
  if (f.totalPlata == null) adauga('suma', NU, 'Totalul', 'Nu am găsit totalul de plată.');
  else if (Math.abs(d) < 0.02) adauga('suma', DA, 'Adunarea rândurilor', `Am obținut ${lei(total)}, la fel ca pe notă.`);
  else if (Math.abs(d) < 0.51 && Number.isInteger(T)) adauga('suma', DA, 'Adunarea rândurilor', `Rândurile fac ${lei(total)}, iar totalul este ${lei(T)}. Pare rotunjit la leu, o diferență de ${lei(Math.abs(d))}.`);
  else adauga('suma', VER, 'Adunarea rândurilor', `Rândurile citite fac ${lei(total)}, dar totalul este ${lei(T)}.`, { dif: Math.abs(d), normal: 'Diferența poate fi o restanță, o plată în avans sau un rând pe care nu l-am citit.', faci: 'Compară tabelul de mai jos cu nota de plată.' });

  const ct = R.filter(r => r.indexNou != null), ctr = ct.filter(r => Math.abs(r.indexNou - r.indexVechi - r.q) > 0.0015);
  if (ct.length && !ctr.length) adauga('index', DA, ct.length === 1 ? 'Contorul de apă' : `Cele ${ct.length} contoare de apă`, `${ct.map(r => `${nr(r.indexNou, 3)} − ${nr(r.indexVechi, 3)} = ${nr(r.q, 3)} m³`).join('; ')}. Compară numerele cu cele de acasă.`);
  ctr.forEach(r => adauga('index', VER, `Contorul „${r.nume}”`, `Între citiri sunt ${nr(rot(r.indexNou - r.indexVechi, 3), 3)} m³, dar plătești ${nr(r.q, 3)} m³.`, { dif: Math.abs(r.indexNou - r.indexVechi - r.q) * r.p, normal: 'Poate fi o citire corectată.', faci: 'Trimite administratorului o poză cu contorul.' }));
  const can = rot(de('canal').reduce((s, r) => s + r.q, 0), 3);
  if (can && f.apaPlatita) { if (Math.abs(can - f.apaPlatita) < 0.002 || Math.abs(can - f.apaContor) < 0.002) adauga('canal', DA, 'Canalizarea', `Se calculează pentru ${nr(can, 3)} m³, cât apa ${f.corectie && Math.abs(can - f.apaPlatita) < 0.002 ? 'după corecție' : 'consumată'}.`); else adauga('canal', NU, 'Canalizarea', `Este calculată pentru ${nr(can, 3)} m³, iar apa pentru ${nr(f.apaPlatita, 3)} m³. Întreabă administratorul care este regula.`); }
  const co = de('corectie');
  if (co.length) { const v = S(co), pr = f.apaContor ? Math.abs(f.corectie) / f.apaContor : 0;
    if (v <= 0) adauga('corectie', DA, 'Corecția la apă', `Este în favoarea ta: plătești cu ${nr(Math.abs(f.corectie), 3)} m³ mai puțin decât arată contoarele, adică ${lei(-v)}.`);
    else adauga('corectie', pr > 0.15 ? VER : DA, 'Corecția la apă', `Plătești în plus ${nr(f.corectie, 3)} m³, adică ${lei(v)}, din diferența dintre contorul blocului și apartamente.`, { dif: pr > 0.15 ? v : 0, normal: 'Apare din citiri făcute în zile diferite sau din pierderi pe țevi.', faci: 'Dacă se repetă în fiecare lună, întreabă dacă a fost căutată o pierdere de apă.' }); }

  const cm = de('comision'); if (cm.length) adauga('comision', VER, cm.length > 1 ? `${cm.length} rânduri se numesc doar „Comision”` : 'Un rând se numește doar „Comision”', `Fac împreună ${lei(S(cm))}, dar nu scrie pentru ce.`, { dif: S(cm), normal: 'Pot fi comisioane bancare ale asociației.', faci: 'Întreabă administratorul ce reprezintă.' });
  const cp = de('comisionplata'); if (cp.length && S(cp) >= 1) adauga('comisionplata', VER, 'Comisioane pentru felul în care plătești', `Ai ${lei(S(cp))} comisioane de plată și transfer.`, { dif: S(cp), normal: 'Unele platforme de plată cer un comision la fiecare plată.', faci: 'Întreabă dacă poți plăti fără comision, de exemplu prin transfer bancar.' });
  for (const [t, ti] of [['restanta', 'Restanță'], ['penalizari', 'Penalizări']]) if (S(de(t)) > 0) adauga(t, VER, ti, `Pe notă apar ${lei(S(de(t)))}.`, { dif: S(de(t)), normal: 'Dacă ai plătit de curând, poate plata nu era înregistrată.', faci: 'Verifică plățile făcute și cere administratorului calculul.' });
  const pers = R.filter(r => r.um === 'pers'); if (pers.length && f.persoane) adauga('persoane', NU, 'Numărul de persoane', `Nota folosește ${nr(f.persoane, 2)}. Fiecare persoană înseamnă ${lei(rot(S(pers) / f.persoane))} pe lună. Dacă numărul s-a schimbat, anunță administratorul.`);
  if (f.cota) adauga('cota', NU, 'Cota-parte', `Nota folosește ${nr(f.cota, 3)}. Arată cât din bloc îți revine, după suprafața apartamentului. Compar-o cu cea din actele locuinței.`);
  adauga('facturi', NU, 'Facturile blocului', 'Nu vedem facturile din spatele sumelor. Poți cere administratorului să ți le arate.');

  C.sort((p, q) => [VER, DA, NU].indexOf(p.stare) - [VER, DA, NU].indexOf(q.stare) || q.dif - p.dif);
  const G = {}; R.forEach(r => { const g = EXPLICATII_BLOC[r.tip][3]; G[g] = rot((G[g] || 0) + r.v); });
  return { C, R, G, estimat: false, total, tva: null, cota: null, totalLuna: T, sold: 0, totalPlata: T, zile: null, pF: null, peZi: null, leiZi: null };
}

// Explicațiile, grupate după felul în care se împart costurile.
const IMPART = [
  ['m³', 'După contoarele tale', 'Scad dacă folosești mai puțină apă.', 'ctr'], ['Gcal', 'După căldura consumată', 'Scad dacă încălzești mai puțin.', 'ctr'], ['kWh', 'După energia consumată', 'Scad dacă folosești mai puțin.', 'ctr'],
  ['pers', 'După numărul de persoane', 'Costul blocului se împarte la toate persoanele declarate, apoi se înmulțește cu câte sunteți voi.', ''],
  ['cota', 'După mărimea apartamentului', 'Fiecare apartament are o cotă-parte, calculată din suprafață. Cu cât e mai mare, cu atât plătești mai mult.', ''],
  ['mp', 'După suprafață', 'Prețul pe metru pătrat, înmulțit cu suprafața apartamentului.', ''], ['ap', 'La fel pentru fiecare apartament', 'Aceeași sumă, indiferent de mărime sau de câte persoane sunt.', ''], ['buc', 'Alte costuri', '', ''], ['lei', 'Costurile lunii', 'Sumele scrise de tine de pe nota de plată.', ''],
];
export function preturiBloc(f, r) {
  const n = (x, z = 4) => x.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: z }), U = { pers: 'persoane', cota: '(cota ta)', ap: 'apartament', 'm³': 'm³' };
  const grup = IMPART.map(([um, t, s, c]) => {
    const gr = {}; f.randuri.filter(x => x.um === um).forEach(x => (gr[x.tip === 'altceva' ? 'altceva' + x.nume : x.tip] ||= []).push(x));
    return [t, s, Object.values(gr).map(xs => {
      const [nume, ce, cine] = EXPLICATII_BLOC[xs[0].tip], v = rot(xs.reduce((a, x) => a + x.v, 0)), q = rot(xs.reduce((a, x) => a + x.q, 0), 3), unP = xs.every(x => x.p === xs[0].p);
      const ct = CONTINE[xs[0].tip] || [];
      return { include: ct[0], nuInclude: ct[1], nume: xs[0].tip === 'altceva' ? xs[0].nume : nume, suma: `${n(v, 2)} lei`, v, proc: v > 0 && r.totalLuna > 0 ? `${v / r.totalLuna < 0.01 ? 'sub 1' : Math.round(v / r.totalLuna * 100)}% din total` : '',
        ce: ce + (xs[0].tip === 'corectie' ? (v <= 0 ? ' Luna aceasta este în favoarea ta.' : ' Luna aceasta plătești în plus.') : ''), cine,
        calcul: unP && um === 'm³' && xs.length > 1 ? `${xs.map(x => nr(x.q, 3)).join(' + ')} = ${nr(q, 3)} m³ × ${n(xs[0].p)} lei` : um === 'lei' ? '' : um === 'ap' ? (xs.length === 1 ? 'Sumă fixă pe apartament' : `${xs.map(x => n(x.v, 2)).join(' + ')} lei`) : xs.map(x => `${nr(x.q, 3)} ${U[um] || um} × ${n(x.p)} lei`).join(' și '),
        pret: um === 'm³' && unP ? `${n(xs[0].p)} lei/m³` : '', extra: f.manual ? [] : xs.map(x => [`„${x.nume}”`, inseamna(x), x]).filter((a, i, L) => a[1] && L.findIndex(b => b[0] === a[0]) === i).map(([a, b, x]) => [a, `${b}${xs.filter(y => y.nume === x.nume).length === 1 && xs.length > 1 ? `: ${n(x.v, 2)} lei` : ''}`]),
        factura: f.manual || xs.every(x => inseamna(x)) ? '' : `Pe notă scrie ${[...new Set(xs.map(x => `„${x.nume}”`))].join(', ')}.` };
    }).sort((a, b) => b.v - a.v), c];
  }).filter(g => g[2].length);
  const pu = t => f.randuri.find(x => x.tip === t && x.um === 'm³')?.p, pa = pu('apa'), pc = pu('canal'), pers = f.randuri.filter(x => x.um === 'pers').reduce((a, x) => a + x.v, 0);
  return { mari: [
    f.apaPlatita ? ['Apă plătită', `${nr(f.apaPlatita, 3)} m³`, f.corectie ? `Contoarele arată ${nr(f.apaContor, 3)} m³, restul e corecție.` : 'Atât arată contoarele.'] : null,
    pa && pc ? ['1 m³ te costă', `${n(pa + pc, 2)} lei`, 'apă rece și canal'] : null,
    f.persoane ? ['Persoane', nr(f.persoane, 2), `Fiecare înseamnă ${lei(rot(pers / f.persoane))} pe lună.`] : null,
    f.cota ? ['Cota ta', nr(f.cota, 3), 'Partea ta din cheltuielile comune.'] : null].filter(Boolean), grup, efect: null, nota: 'Sumele sunt cele de pe nota de plată. TVA nu apare separat: de obicei este deja inclusă, pentru că asociația împarte facturile cu tot cu TVA.' };
}
