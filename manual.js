// „Nu am PDF, scriu cifrele”: câmpurile pentru fiecare fel de factură și transformarea lor în rânduri.
import { rot } from './cititor.js';
import { lei, nr } from './reguli.js';

// Rețeaua de distribuție se află din județ.
export const JUDETE = {
  delgaz: 'Bacău, Botoșani, Iași, Neamț, Suceava, Vaslui',
  deer: 'Alba, Bihor, Bistrița-Năsăud, Brașov, Brăila, Buzău, Cluj, Covasna, Dâmbovița, Galați, Harghita, Maramureș, Mureș, Prahova, Satu Mare, Sălaj, Sibiu, Vrancea',
  oltenia: 'Argeș, Dolj, Gorj, Mehedinți, Olt, Teleorman, Vâlcea',
  rer: 'Arad, București, Caraș-Severin, Călărași, Constanța, Giurgiu, Hunedoara, Ialomița, Ilfov, Timiș, Tulcea',
};
export const FELURI = [['curent', 'Curent'], ['gaz', 'Gaze'], ['apa', 'Apă'], ['bloc', 'Întreținere']];

// [cheie, etichetă, tip, obligatoriu, exemplu]; tip: q = cantitate, p = preț, l = lei, d = dată, j = județ, m = lună
const PER = [['deLa', 'Perioada, de la', 'd', 1], ['panaLa', 'Perioada, până la', 'd', 1]];
const FINAL = [['totalLuna', 'Totalul facturii, cu TVA (lei)', 'l'], ['sold', 'Sold anterior (lei)', 'l'], ['totalPlata', 'Total de plată (lei)', 'l']];
const INDEX = [['indexVechi', 'Indexul vechi', 'q'], ['indexNou', 'Indexul nou', 'q']];
export const CAMPURI = {
  curent: [['consum', 'Consum (kWh)', 'q', 1, 'de exemplu 150'], ['pret', 'Prețul energiei, fără TVA (lei/kWh)', 'p', 1, 'de exemplu 0,60'], ...PER, ['judet', 'Județul locuinței', 'j', 1], ...FINAL, ...INDEX],
  gaz: [['consum', 'Consum (kWh)', 'q', 1, 'de exemplu 900'], ['pret', 'Prețul gazului, fără TVA (lei/kWh)', 'p', 1, 'de exemplu 0,20'], ...PER, ['distributie', 'Distribuție, fără TVA (lei/kWh)', 'p'], ['transport', 'Transport, fără TVA (lei/kWh)', 'p'],
    ['reducere', 'Reducere prin lege, fără TVA (lei/kWh)', 'p'], ['servicii', 'Servicii și abonament, fără TVA (lei)', 'l'], ...FINAL, ['indexVechi', 'Indexul vechi (m³)', 'q'], ['indexNou', 'Indexul nou (m³)', 'q'], ['pcs', 'Puterea calorică (kWh/m³)', 'p', 0, 'de exemplu 10,5']],
  apa: [['consum', 'Apă consumată (m³)', 'q', 1, 'de exemplu 8'], ['pret', 'Prețul apei, fără TVA (lei/m³)', 'p', 1, 'de exemplu 6,50'], ...PER, ['canal', 'Prețul la canalizare, fără TVA (lei/m³)', 'p'], ['mcCanal', 'Canalizare (m³), dacă diferă de apă', 'q'],
    ['ploaie', 'Apă de ploaie, fără TVA (lei)', 'l'], ...FINAL, ['indexVechi', 'Indexul vechi (m³)', 'q'], ['indexNou', 'Indexul nou (m³)', 'q']],
  bloc: [['luna', 'Luna', 'm', 1], ['apa', 'Apă rece (lei)', 'l'], ['apacalda', 'Apă caldă (lei)', 'l'], ['canal', 'Canalizare (lei)', 'l'], ['caldura', 'Căldură (lei)', 'l'], ['curent', 'Curent în spațiile comune (lei)', 'l'], ['salubritate', 'Salubritate (lei)', 'l'],
    ['administrare', 'Administrare (lei)', 'l'], ['curatenie', 'Curățenie (lei)', 'l'], ['lift', 'Lift (lei)', 'l'], ['reparatii', 'Fond de reparații (lei)', 'l'], ['altceva', 'Alte costuri (lei)', 'l'], ['restanta', 'Restanță (lei)', 'l'], ['totalPlata', 'Total de plată (lei)', 'l']],
};
export const AJUTOR = {
  curent: 'Completează câmpurile obligatorii și apasă butonul. Celelalte ajută la verificări.',
  gaz: 'Scrie distribuția și transportul doar dacă apar separat pe factură. Dacă sunt incluse în prețul gazului, lasă-le goale.',
  apa: 'Dacă plătești și canalizare, scrie și prețul ei. Celelalte câmpuri ajută la verificări.',
  bloc: 'Alege luna și scrie sumele pe care le găsești pe nota de plată. Lasă goale costurile pe care nu le ai.',
};
export const MINIM = { curent: '2025-01-01', gaz: '2019-01-01', apa: '2019-01-01' };

// Întoarce [mesaj, câmp] dacă o cifră nu are sens.
export function greseala(fel, n, azi) {
  if (fel === 'bloc') return CAMPURI.bloc.some(([k, , t]) => t === 'l' && k !== 'totalPlata' && n[k]) ? (n.totalPlata <= 0 ? ['Totalul de plată trebuie să fie mai mare decât 0.', 'totalPlata'] : null) : ['Scrie cel puțin o sumă de pe nota de plată.', 'apa'];
  const gresit = (k, a, b, t) => (n[k] != null && !(n[k] >= a && n[k] <= b) ? [t, k] : null);
  if (!(n.consum > 0)) return ['Consumul trebuie să fie mai mare decât 0.', 'consum'];
  const g = fel === 'apa' ? gresit('pret', 0.5, 60, 'Prețul apei pare greșit. Scrie-l în lei pentru un metru cub, de exemplu 6,50.') || gresit('canal', 0.5, 60, 'Prețul la canalizare pare greșit. Scrie-l în lei pentru un metru cub, de exemplu 5,90.') || gresit('mcCanal', 0.001, 1e6, 'Cantitatea la canalizare trebuie să fie mai mare decât 0.') || gresit('ploaie', 0, 1e6, 'Suma nu poate fi negativă.')
    : fel === 'gaz' ? gresit('pret', 0.03, 2, 'Prețul gazului pare greșit. Scrie-l în lei pentru un kWh, de exemplu 0,20.') || gresit('distributie', 0, 0.5, 'Prețul distribuției pare greșit. Scrie-l în lei pentru un kWh, de exemplu 0,065.') || gresit('transport', 0, 0.2, 'Prețul transportului pare greșit. Scrie-l în lei pentru un kWh, de exemplu 0,010.')
      || (n.reducere != null && !(Math.abs(n.reducere) < n.pret + (n.distributie || 0) + (n.transport || 0)) ? ['Reducerea este mai mare decât prețul. Scrie-o în lei pentru un kWh, de exemplu 0,04.', 'reducere'] : null) || gresit('servicii', 0, 1e5, 'Suma nu poate fi negativă.') || gresit('pcs', 8, 13, 'Puterea calorică este, de obicei, între 9 și 12 kWh/m³.')
      : gresit('pret', 0.05, 5, 'Prețul energiei pare greșit. Scrie-l în lei pentru un kWh, de exemplu 0,60.');
  if (g) return g;
  for (const k of ['deLa', 'panaLa']) if (n[k] > azi) return ['Perioada de pe factură nu poate fi în viitor. Alege cel târziu data de azi.', k];
  if (n.panaLa < n.deLa) return ['Data de sfârșit este înaintea celei de început.', 'panaLa'];
  if (n.deLa < MINIM[fel]) return [fel === 'curent' ? 'Avem tarife oficiale doar din 2025. Alege o perioadă mai nouă.' : 'Alege o perioadă de după 1 ianuarie 2019.', 'deLa'];
  if (fel === 'curent' && n.panaLa > '2027-12-31') return ['Avem tarife oficiale doar pentru 2025, 2026 și 2027.', 'panaLa'];
  for (const k of ['indexVechi', 'indexNou']) if (n[k] < 0) return ['Indexul de pe contor nu poate fi negativ.', k];
  if ((n.indexVechi == null) !== (n.indexNou == null)) return ['Scrie ambele indexuri sau lasă-le goale pe amândouă.', n.indexVechi == null ? 'indexVechi' : 'indexNou'];
  if (n.indexVechi > n.indexNou) return ['Indexul vechi trebuie să fie mai mic sau egal cu cel nou. Dacă ți s-a schimbat contorul, lasă ambele câmpuri goale.', 'indexVechi'];
  if (n.totalLuna <= 0) return ['Totalul facturii trebuie să fie mai mare decât 0.', 'totalLuna'];
  return null;
}

// Din cifrele scrise face aceeași structură ca după citirea unui PDF.
export function construieste(fel, n) {
  const f = { manual: true, randuri: [], deLa: n.deLa, panaLa: n.panaLa, totalLuna: n.totalLuna, sold: n.sold, totalPlata: n.totalPlata, consum: n.consum, indexVechi: n.indexVechi, indexNou: n.indexNou };
  if (fel === 'curent') return { ...f, zona: n.judet };
  const rand = (tip, q, p, um, x = {}) => f.randuri.push({ tip, nume: '', q, p, v: rot(q * p), um, interval: null, ...x });
  if (fel === 'gaz') {
    rand('gaz', n.consum, n.pret, 'kWh');
    if (n.distributie) rand('distributie', n.consum, n.distributie, 'kWh');
    if (n.transport) rand('transport', n.consum, n.transport, 'kWh');
    if (n.reducere) rand('limitare', -n.consum, Math.abs(n.reducere), 'kWh');
    if (n.servicii) rand('serviciu', 1, n.servicii, 'buc', { nume: 'Servicii și abonament' });
    if (n.pcs && n.indexNou != null) { f.pcs = n.pcs; f.mc = rot(n.indexNou - n.indexVechi, 3) || undefined; }
    return { ...f, fel, compozitie: [], finale: [] };
  }
  if (fel === 'apa') {
    const cota = n.panaLa >= '2025-08-01' ? 0.11 : 0.09, cu = v => ({ cota, tva: rot(v * cota) });
    rand('apa', n.consum, n.pret, 'm³', cu(rot(n.consum * n.pret)));
    if (n.canal) { const q = n.mcCanal ?? n.consum; rand('canalizare', q, n.canal, 'm³', cu(rot(q * n.canal))); }
    if (n.ploaie) f.randuri.push({ tip: 'meteorica', nume: '', q: null, p: null, v: n.ploaie, um: '', interval: null, ...cu(n.ploaie) });
    return { ...f, fel };
  }
  for (const [k, l, t] of CAMPURI.bloc) if (t === 'l' && k !== 'totalPlata' && n[k]) rand(k, 1, n[k], 'lei', { nume: l.replace(' (lei)', '') });
  return { manual: true, fel, randuri: f.randuri, luna: n.luna, totalPlata: n.totalPlata };
}

// Verificările care au sens când nu există un PDF.
export function verificaManual(f, r) {
  if (!f.fel) return r;
  const scot = new Set(['suma', 'tva', 'dublu', 'cota', 'rand']); if (f.indexNou == null || f.fel === 'gaz') { scot.add('index'); scot.add('pcs'); }
  const C = r.C.filter(c => !scot.has(c.id)), adauga = (stare, titlu, text, o = {}) => C.push({ id: 'manual', stare, titlu, text, dif: 0, ...o });
  const calc = rot(r.total + (r.tva || 0)), dat = f.fel === 'bloc' ? f.totalPlata : f.totalLuna, unde = f.fel === 'bloc' ? 'nota de plată' : 'factură';
  if (dat == null) adauga('nu', 'Totalul', `Nu ai scris totalul de pe ${unde}, așa că nu avem cu ce să comparăm calculul.`);
  else {
    const d = rot(dat - calc);
    if (Math.abs(d) <= Math.max(0.1, calc * 0.005) || (f.fel === 'bloc' && Math.abs(d) < 0.51)) adauga('ok', 'Totalul', `Din cifrele scrise de tine rezultă ${lei(calc)}. Pe ${unde} este ${lei(dat)}${Math.abs(d) > 0.004 ? ', o diferență mică, din rotunjiri' : ''}.`);
    else adauga('verifica', 'Totalul nu se potrivește', `Din cifrele scrise de tine rezultă ${lei(calc)}. Pe ${unde} este ${lei(dat)}.`, { dif: Math.abs(d), normal: `Poate lipsește un cost care apare pe ${unde}, dar nu l-ai scris aici.`, faci: `Verifică dacă ai scris toate rândurile și dacă prețurile sunt fără TVA.`.replace(f.fel === 'bloc' ? ' și dacă prețurile sunt fără TVA' : '\u0000', '') });
  }
  if (f.fel === 'gaz' && f.mc && f.pcs) {
    const k = rot(f.mc * f.pcs, 1);
    if (Math.abs(k - f.consum) <= Math.max(2, f.consum * 0.01)) adauga('ok', 'Consumul din contor', `${nr(f.mc, 3)} m³ × ${nr(f.pcs, 3)} = ${nr(k, 1)} kWh, aproape la fel ca pe factură.`);
    else adauga('verifica', 'Consumul din contor', `${nr(f.mc, 3)} m³ × ${nr(f.pcs, 3)} fac ${nr(k, 1)} kWh, dar pe factură sunt ${nr(f.consum, 1)} kWh.`, { normal: 'Poate factura conține o estimare sau o regularizare.', faci: 'Verifică indexurile și puterea calorică de pe factură.' });
  }
  const O = ['verifica', 'ok', 'nu']; C.sort((p, q) => O.indexOf(p.stare) - O.indexOf(q.stare) || q.dif - p.dif);
  return { ...r, C };
}
