// Tarife reglementate, în lei/kWh, fără TVA. Se actualizează când ANRE publică ordine noi.
// est: true = estimare; aplicația o folosește la calcul, dar nu semnalează diferențe față de ea.
// v poate fi o listă, când în aceeași perioadă au circulat mai multe valori.
export const ACTUALIZAT = '28 decembrie 2026';
export const ZONE = {
  delgaz: 'Delgaz Grid (Moldova)',
  deer: 'Distribuție Energie Electrică România (Transilvania, Muntenia Nord)',
  oltenia: 'Distribuție Energie Oltenia',
  rer: 'Rețele Electrice România (București, Banat, Dobrogea)',
};
const P25 = ['2025-01-01', '2025-04-30'], T25 = ['2025-01-01', '2025-12-31'], A25 = ['2025-07-01', '2025-12-31'], A26 = ['2026-01-01', '2026-12-31'], A27 = ['2027-01-01', '2027-12-31'];
const t = (tip, [de, la], v, x = {}) => ({ tip, de, la, v: [].concat(v), ...x });
export const TARIFE = [
  t('distributie', T25, 0.35323, { zona: 'delgaz' }), t('distributie', T25, 0.35093, { zona: 'deer' }), t('distributie', T25, 0.36353, { zona: 'oltenia' }), t('distributie', T25, 0.29408, { zona: 'rer' }),
  t('distributie', A26, 0.38789, { zona: 'delgaz' }), t('distributie', A27, 0.41913, { zona: 'delgaz' }),
  t('distributie', A26, 0.35534, { zona: 'deer' }), t('distributie', A27, 0.38129, { zona: 'deer' }),
  t('distributie', A26, 0.33325, { zona: 'oltenia' }), t('distributie', A27, 0.36496, { zona: 'oltenia' }),
  t('distributie', A26, 0.31739, { zona: 'rer' }), t('distributie', A27, 0.35731, { zona: 'rer' }),
  t('transport', T25, 0.03303), t('transport', A26, 0.03645), t('transport', A27, 0.04019),
  t('introducere', T25, 0.00329), t('introducere', A26, 0.00363), t('introducere', A27, 0.0042),
  t('sistem', P25, 0.01151), t('sistem', ['2025-08-01', '2025-08-31'], 0.00704), t('sistem', ['2025-09-01', '2025-12-31'], 0.01279), t('sistem', ['2026-01-01', '2026-09-30'], 0.0147), t('sistem', ['2026-10-01', '2026-12-31'], 0.01272), t('sistem', A27, 0.01272),
  t('cogenerare', ['2025-01-01', '2025-06-30'], 0.0035), t('cogenerare', ['2025-07-01', '2025-10-31'], 0.0084), t('cogenerare', ['2025-11-01', '2026-06-30'], 0.0136),
  t('cogenerare', ['2026-07-01', '2026-10-31'], 0.0145), t('cogenerare', ['2026-11-01', '2026-12-31'], 0.0157),
  t('cogenerare', A27, 0.0122),
  t('cfd', ['2025-04-01', '2025-12-31'], 0.000206), t('cfd', A26, 0.000144), t('cfd', A27, 0.000182),
  t('certificate', ['2025-01-01', '2025-01-31'], 0.0721318), t('certificate', ['2025-02-01', '2025-12-31'], 0.0725416),
  t('certificate', ['2026-01-01', '2026-01-31'], 0.0730369), t('certificate', ['2026-02-01', '2026-12-31'], 0.0740192), t('certificate', A27, 0.0755, { est: true }),
  // Acciza 2027: OUG 54/2026 păstrează indicele din septembrie 2025, deci nivelul din 2026. Lista oficială a Ministerului Finanțelor nu a fost găsită la 28.12.2026.
  t('acciza', T25, [0.00724, 0.00362]), t('acciza', A26, [0.00768, 0.00384]), t('acciza', A27, 0.00768, { est: true }),
];
// Prețuri finale, stabilite după încheierea anului și folosite la regularizare (certificate 2025: Ordin ANRE 3/2026).
export const REGULARIZARI = { certificate: { 2025: 0.0731017 } };
export const TVA = [['2025-08-01', '2027-12-31', 0.21], ['2017-01-01', '2025-07-31', 0.19]];
export const cotaTva = d => (TVA.find(([a, b]) => d >= a && d <= b) || [0, 0, 0.21])[2];
export const tarifePentru = (tip, de, la, zona) =>
  TARIFE.filter(x => x.tip === tip && x.de <= la && x.la >= de && (!x.zona || !zona || x.zona === zona));
