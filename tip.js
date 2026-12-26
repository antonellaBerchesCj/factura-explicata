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
  if (est) return ['Factură estimată', `Contorul nu a fost citit, deci consumul este aproximativ. Diferența se corectează după citire.${cor}`];
  if (s.auto || f.citire === 'autocitit') return ['Index transmis de tine', `Consumul este calculat după indexul comunicat furnizorului, nu este estimat.${cor}`];
  if (s.cit || f.citire === 'citit') return ['Contor citit', `Consumul este cel măsurat de contor, nu este estimat.${cor}`];
  if (f.indexNou != null || f.contoare) return ['Consum din indexuri', `Consumul este diferența dintre indexul nou și cel vechi. Factura nu spune clar dacă indexul a fost citit sau estimat.${cor}`];
  return ['Citire nemenționată', `Factura nu spune clar dacă consumul a fost citit de pe contor sau estimat.${cor}`];
}
