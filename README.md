# Factura pe înțelesul tău

Aplicație web gratuită care explică pe înțelesul tuturor facturile de curent, gaze și apă și nota de plată de la bloc. Încarci PDF-ul și afli pentru ce plătești, cum s-a calculat și ce merită verificat.

- **Datele personale rămân la tine.** Factura este citită doar pe dispozitivul tău. Numele, adresa și codul de client nu sunt trimise, salvate sau folosite de nimeni. Site-ul numără doar vizitele, cu Cloudflare Web Analytics, fără cookie-uri.
- **Fără AI.** Raportul este făcut numai cu reguli și calcule fixe.
- **Fără cont și fără reclame.**

## Ce facturi poate citi

| Fel | Furnizori | În lucru |
| --- | --- | --- |
| Curent electric | E.ON Energie România, ENGIE România, Electrica Furnizare, Nova Power & Gas, PPC Energie (fostul Enel), Hidroelectrica, Premier Energy Furnizare, Tinmar Energy | MET România Energy, Axpo Energy România, Alive Capital |
| Gaze naturale | Hidroelectrica, Electrica Furnizare, PPC Energie, Premier Energy Furnizare, Nova Power & Gas, ENGIE România, E.ON Energie România, Tinmar Energy | Romgaz, Gaz Est, Gaz Nord Est, Gaz Vest Trading, Axpo Energy România |
| Apă și canalizare | Apa Nova București, Aquatim, Compania de Apă Someș, ApaVital Iași, Compania de Apă Arad, Aquaserv, Aquacaraș, Apa Canal Galați, Hidro Prahova, Compania Regională de Apă Bacău | – |
| Întreținere bloc | note de plată E-BLOC | – |

**Nu poate citi:** poze, facturi scanate, PDF-uri cu parolă și facturi din afara României. Dacă nu ai PDF, poți scrie cifrele manual.

## Cum o folosești

1. Descarcă factura PDF din e-mail sau din contul tău de client.
2. Alege fișierul și apasă „Generează explicația”.

## Pornire pe calculator

Ai nevoie de Python. În folderul proiectului, rulează:

```bash
py -m http.server 8000
```

Apoi deschide <http://localhost:8000>. Pe macOS și Linux, scrie `python3` în loc de `py`.

## Limite

- Verificările sunt orientative. O diferență nu înseamnă automat că factura este greșită.
- Tarifele oficiale sunt comparate doar la curent, pentru facturi din 2025, 2026 și 2027.
- O parte din tarife provin din presă și trebuie confirmate în ordinele ANRE.
- Nu verifică energia livrată în rețea de prosumatori.

## Licență

[MIT](LICENSE), © 2026 Antonella. PDF.js, din `vendor/`, are licența Apache 2.0.
