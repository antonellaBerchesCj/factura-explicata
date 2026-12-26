// Tarife reglementate, în lei/kWh, fără TVA. Se actualizează când ANRE publică ordine noi.
// est: true = estimare; aplicația o folosește la calcul, dar nu semnalează diferențe față de ea.
// v poate fi o listă, când în aceeași perioadă au circulat mai multe valori.
export const ACTUALIZAT = '23 decembrie 2026';
export const ZONE = {
  delgaz: 'Delgaz Grid (Moldova)',
  deer: 'Distribuție Energie Electrică România (Transilvania, Muntenia Nord)',
  oltenia: 'Distribuție Energie Oltenia',
  rer: 'Rețele Electrice România (București, Banat, Dobrogea)',
};
const A25 = ['2025-07-01', '2025-12-31'], A26 = ['2026-01-01', '2026-12-31'], A27 = ['2027-01-01', '2027-12-31'];
const t = (tip, [de, la], v, x = {}) => ({ tip, de, la, v: [].concat(v), ...x });
export const TARIFE = [
  t('distributie', A26, 0.38789, { zona: 'delgaz' }), t('distributie', A27, 0.41913, { zona: 'delgaz' }),
  t('distributie', A26, 0.35534, { zona: 'deer' }), t('distributie', A27, 0.38129, { zona: 'deer' }),
  t('distributie', A26, 0.33325, { zona: 'oltenia' }), t('distributie', A27, 0.36496, { zona: 'oltenia' }),
  t('distributie', A26, 0.31739, { zona: 'rer' }), t('distributie', A27, 0.35731, { zona: 'rer' }),
  t('transport', A25, 0.03303), t('transport', A26, 0.03645), t('transport', A27, 0.04019),
  t('introducere', A25, 0.00329), t('introducere', A26, 0.00363),
  t('sistem', A25, 0.01279), t('sistem', A26, [0.0147, 0.01272]), t('sistem', A27, 0.01272, { est: true }),
  t('cogenerare', ['2025-07-01', '2025-10-31'], 0.0084), t('cogenerare', ['2025-11-01', '2026-06-30'], 0.0136),
  t('cogenerare', ['2026-07-01', '2026-10-31'], 0.0145), t('cogenerare', ['2026-11-01', '2026-12-31'], 0.0157),
  t('cogenerare', A27, 0.0122),
  t('cfd', A25, 0.000206), t('cfd', A26, 0.000144), t('cfd', A27, 0.000182),
  t('certificate', A25, 0.0725416), t('certificate', A26, 0.0740192), t('certificate', A27, 0.0755, { est: true }),
  t('acciza', A25, [0.00724, 0.00362]), t('acciza', A26, [0.00768, 0.00384]), t('acciza', A27, 0.00768, { est: true }),
];
export const TVA = [['2025-08-01', '2027-12-31', 0.21], ['2017-01-01', '2025-07-31', 0.19]];
export const cotaTva = d => (TVA.find(([a, b]) => d >= a && d <= b) || [0, 0, 0.21])[2];
export const tarifePentru = (tip, de, la, zona) =>
  TARIFE.filter(x => x.tip === tip && x.de <= la && x.la >= de && (!x.zona || !zona || x.zona === zona));
