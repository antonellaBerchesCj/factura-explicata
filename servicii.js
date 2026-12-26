// Abonamentele de asistență E.ON ServExpress. Sursa: eon.ro, verificat la 26 decembrie 2026.
import { cheie } from './cititor.js';

const PAG = 'https://www.eon.ro/servicii-asistenta';
const BAZA = 'Asistență tehnică și intervenții de urgență, zi și noapte, la centrala termică și la instalația electrică';
const LIMITE = 'Cel mult 2 intervenții pe an de contract, fiecare de cel mult 650 lei, cu TVA. Cele două sume nu se pot aduna pentru o singură reparație. Tehnicianul ajunge în cel mult 6 ore de la apel.';
const DURATA = 'După eon.ro, contractul este pe 24 de luni și se prelungește singur, dacă nu anunți în scris că nu mai vrei.';
const IESIRE = 'Scrii la E.ON, pe pagina pentru ieșirea anticipată din contract. Dacă serviciile primite au costat mai mult decât ai plătit până atunci, achiți diferența.';
const URGENTA = 'Suni la 0232 421 999 sau apeși „Ai o urgență?” în aplicația Myline.';
const LINK_IESIRE = 'https://www.eon.ro/servicii-suport-clienti/solutii-servicii/denuntare-contract-servexpress';
const lunar = (include, pret) => ({ include, extra: [['Limite', LIMITE], ['Durata', DURATA], ['La urgență', URGENTA], ['Cum renunți', IESIRE], ['Preț pe eon.ro', `${pret} lei pe lună, cu TVA, în decembrie 2026. Tu plătești prețul din contractul tău.`]], link: PAG, iesire: LINK_IESIRE });
const rata = (include, pret, link) => ({ include, extra: [['Durata', '6 luni, cu plată în fiecare lună.'], ['Cum renunți', 'Poți cere oricând ieșirea din contract. Dacă echipamentul a fost deja montat, plătești restul de bani.'], ['Preț pe eon.ro', `${pret} lei pe lună, cu TVA, în decembrie 2026. Tu plătești prețul din contractul tău.`]], link, iesire: LINK_IESIRE });

const PACHETE = [
  [/cleanfilter/, rata('Filtru magnetic pentru centrală, soluție care protejează instalația de încălzire, livrare și montaj', 247, 'https://www.eon.ro/servexpress-clean-filter')],
  [/protect/, rata('Senzor care detectează scurgerile de gaz, electrovalvă care oprește gazul, montaj și revizia instalației de gaz', 237, 'https://www.eon.ro/servexpress-protect')],
  [/max/, lunar(`${BAZA}. În plus: verificarea sau revizia instalației de gaz, verificarea centralei și un senzor de gaz cu electrovalvă, montat`, 91)],
  [/servexpresspro/, lunar(`${BAZA}. În plus: verificarea sau revizia instalației de gaz și verificarea periodică a centralei, cele obligatorii`, 39)],
  [/start|eco/, { include: 'Pachetul ECO se numește START din 1 noiembrie 2026. Pagina E.ON nu spune ce conține, deci verifică în contract', extra: [['Cum renunți', IESIRE]], link: PAG, iesire: LINK_IESIRE }],
  [/./, lunar(`${BAZA}. Verificările obligatorii la gaz și la centrală nu intră în acest pachet`, 16)],
];

export function pachet(nume) {
  const k = cheie(nume || ''); if (!/servexpress/.test(k)) return null;
  return { ce: 'Un abonament de asistență pentru casă, de la E.ON. Nu este gaz și nu este curent: îl plătești lunar, separat de consum.', ...PACHETE.find(([re]) => re.test(k))[1] };
}
