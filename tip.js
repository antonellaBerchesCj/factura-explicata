// Ce fel de factură este: regularizare, estimare, citire sau corecție. Se arată sus, înainte de sumă.
import { randuri, fara } from './cititor.js';

const FEL = 'regularizare|estimare|estimat|estimata|autocitire|citire|citit';
const caut = s => { const t = fara(s); return { reg: /regulariz/.test(t), est: /estima/.test(t), auto: /autocit/.test(t), cit: /(?<!auto)citi(re|t)/.test(t) }; };

// „Tip factură: Regularizare” sau un rând care conține doar „Regularizare + Estimare”
export function tipScris(pagini) {
  const L = randuri(pagini).slice(0, 90), singur = new RegExp(`^(${FEL})(\\s*\\+\\s*(${FEL}))*$`);
  for (const [i, r] of L.entries()) {
    const j = r.cel.findIndex(c => /^tip factur/.test(fara(c.t)));
    if (j < 0) continue;
    const s = [r.cel[j].t.replace(/^[^:]*:?/, ''), r.cel[j + 1]?.t].find(x => x && singur.test(fara(x).trim()));
    if (s) return caut(s);
  }
  const c = L.find(r => r.pagina === 0 && r.cel.some(c => c.x < 60 && /regulariz|estima/.test(fara(c.t)) && singur.test(fara(c.t).trim())));
  return c ? caut(c.cel.find(x => singur.test(fara(x.t).trim())).t) : null;
}

export function tipFactura(f, r) {
  if (f.fel === 'bloc' || !f.randuri?.length) return null;
  const s = f.tipScris || {}, reg = s.reg || r.scazut || f.facturatAnterior, est = s.est || (!s.reg && !s.auto && !s.cit && f.citire === 'estimat') || f.citire === 'partial';
  const scad = r.scazut || f.facturatAnterior ? ' Ce ai plătit deja pe estimare s-a scăzut.' : '', cor = f.regularizari?.length ? ' Factura conține și o corecție pentru o perioadă trecută.' : '';
  if (f.doarRegularizare) return ['Factură de corecție', 'Nu plătești consum nou. Se corectează doar sume din facturi mai vechi.'];
  if (reg && est) return ['Regularizare și estimare', `O parte din consum este măsurată de contor, iar pentru ultimele zile este aproximativă.${scad}${cor}`];
  if (reg) return ['Factură de regularizare', `Consumul măsurat se compară cu ce ți s-a facturat înainte pe estimare. Plătești sau primești înapoi diferența, deci suma poate fi neobișnuit de mare sau de mică.${scad}${cor}`];
  if (f.citire === 'partial') return ['Estimată în parte', `Contorul a fost citit, dar pentru ultimele zile consumul este aproximativ. Diferența se corectează la următoarea citire.${cor}`];
  if (est) return ['Factură estimată', `Contorul nu a fost citit, deci consumul este aproximativ. Diferența se corectează după citire.${cor}`];
  if (s.auto || f.citire === 'autocitit') return ['Index transmis de tine', `Consumul este calculat după indexul comunicat furnizorului, nu este estimat.${cor}`];
  if (s.cit || f.citire === 'citit') return ['Contor citit', `Consumul este cel măsurat de contor, nu este estimat.${cor}`];
  if (f.indexNou != null || f.contoare) return ['Consum din indexuri', `Consumul este diferența dintre indexul nou și cel vechi. Factura nu spune clar dacă indexul a fost citit sau estimat.${cor}`];
  return ['Citire nemenționată', `Factura nu spune clar dacă consumul a fost citit de pe contor sau estimat.${cor}`];
}

// Serviciu universal sau ofertă din piață, doar la curent. Întoarce 'da', 'nu' sau null (nu scrie clar).
// Textele legale pomenesc serviciul universal pe orice factură, deci contează doar locul unde este scrisă oferta clientului.
const ETICHETA = /^(tip(ul)?|oferta|tarif(ul)?|produs(ul)?|denumire|regim(ul)?|categori[ea]|piata|contract)\b[^:]{0,45}:/;
const DOAR_SU = /^(client(ul)? casnic[ ,:-]*)?(in )?((regim(ul)?|pret(ul)?|tarif(ul)?) (de |din )?)?serviciu(l)? universal( casnic)?$/, DOAR_PC = /^(client(ul)? casnic[ ,:-]*)?(pe |in )?(piata|regim) concurential[a]?$/;
export function regim(pagini, f) {
  if (f.fel || !f.electric) return null;
  const L = randuri(pagini); let da = (f.randuri || []).some(r => /serviciu(l)? universal/.test(fara(r.nume || ''))), nu = false;
  // Electrica: „denumire produs contractat: …”, în mijlocul unui rând care poate continua pe rândul următor
  L.forEach((r, i) => {
    const m = `${r.t} ${L[i + 1]?.pagina === r.pagina ? L[i + 1].t : ''}`.replace(/\s+/g, ' ').match(/denumire produs contractat ?: ?([^,;:]{3,60})/i);
    if (!m || !r.k.includes('denumireprodus')) return;
    if (/serviciu(l)? universal/.test(fara(m[1])) || /\bSU\b/.test(m[1])) da = true; else if (/^\p{L}{3}/u.test(m[1])) nu = true;
  });
  L.forEach((r, i) => r.cel.forEach((c, j) => {
    const t = fara(c.t).trim(); if (t.length > 110) return;
    // un rând de tabel sau de paragraf care continuă rândul de deasupra nu este oferta clientului
    const sus = L[i - 1]?.pagina === r.pagina && L[i - 1].cel.some(a => Math.abs(a.x - c.x) < 40 && /(\b(in|de|ai|al|pe|din|cu|regim|si|sau)|,)$/.test(fara(a.t).trim()));
    const et = ETICHETA.test(t) && !/clientilor|clienti\b|temei|conditii/.test(t), val = et ? t.slice(t.indexOf(':') + 1) : '';
    const inainte = j > 0 && ETICHETA.test(fara(r.cel[j - 1].t).trim());
    if (/serviciu(l)? universal/.test(val) || (et && /\bSU\b/.test(c.t.slice(c.t.indexOf(':') + 1))) || (DOAR_SU.test(t) && (inainte || !sus))) da = true;
    // Hidroelectrica: „Ofertă client casnic: Viitor Hidro” este numele unei oferte din piață
    if (/^oferta client casnic/.test(t) && et && /\p{L}{3}/u.test(val) && !/serviciu(l)? universal|ultima instanta/.test(val)) nu = true;
    if (/concurential|tarif negociat/.test(val) || (DOAR_PC.test(t) && (inainte || !sus))) nu = true;
  }));
  return da === nu ? null : da ? 'da' : 'nu';
}
export const TEXT_REGIM = {
  da: ['Ești în serviciul universal', 'Așa scrie pe factură. Este contractul garantat prin lege, în care ajungi dacă nu ai ales o ofertă din piață. ANRE aprobă forma contractului, dar prețul îl stabilește furnizorul. E.ON, Electrica și PPC au anunțat prețuri mai mari pentru serviciul universal de la 1 ianuarie 2027. Prețul tău nou este în notificarea primită de la furnizor.'],
  nu: ['Nu ești în serviciul universal', 'Pe factură apare o ofertă din piață. Prețul energiei este cel din contractul tău.'],
  neclar: ['Serviciu universal: nu scrie clar', 'Factura nu spune clar dacă ești în serviciul universal, adică în contractul primit automat când nu alegi o ofertă. Caută „Serviciu Universal” sau „SU” pe prima pagină ori în anexă, la datele despre locul de consum. Dacă nu găsești, întreabă furnizorul.'],
};
