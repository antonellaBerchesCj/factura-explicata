# Factura pe înțelesul tău

Aplicație web gratuită care explică pe înțelesul tuturor facturile de curent, gaze și apă și nota de plată de la bloc. Încarci PDF-ul și afli pentru ce plătești, cum s-a calculat și ce merită verificat.

- **Factura rămâne la tine.** Este citită direct în browser. Nu este trimisă și nu este păstrată nicăieri.
- **Fără AI, fără cont, fără reclame.**

## Ce facturi poate citi

| Fel | Testate pe facturi reale |
| --- | --- |
| Curent | Enel, PPC, E.ON, ENGIE, Premier Energy, Electrica (doar o factură de regularizare) |
| Gaze | E.ON, ENGIE, Premier Energy |
| Apă | o factură cu apă și servicii fixe, de la un singur furnizor |
| Întreținere la bloc | note de plată în formatul E-BLOC |

Poate citi și facturi de la alți furnizori, de exemplu Hidroelectrica, dar pe acelea nu le-am testat cu documente reale și pot lipsi cifre. Compară mereu totalul și consumul cu factura.

**Nu poate citi:** poze, facturi scanate, PDF-uri cu parolă și facturi din afara României. La curent, poți scrie cifrele manual.

## Cum o folosești

1. Descarcă factura PDF din e-mail sau din contul tău de client.
2. Alege fișierul și apasă „Generează explicația”.

## Pornire pe calculator

Ai nevoie de Python. În folderul proiectului, rulează:

```bash
py -m http.server 8000
```

Apoi deschide <http://localhost:8000>. Pe macOS și Linux, scrie `python3` în loc de `py`.

## Publicare gratuită

Pe GitHub: Settings → Pages → „Deploy from a branch” → `main` și `/ (root)` → Save.

Merge și pe Cloudflare Pages sau Netlify, fără comandă de build. Acolo se aplică și protecțiile din fișierul `_headers`.

## Actualizarea tarifelor

Tarifele la curent sunt în `tarife.js`, în lei/kWh, fără TVA. Când apare un ordin ANRE nou, adaugă o linie pentru perioada nouă, păstrează liniile vechi și schimbă data din `ACTUALIZAT`. Textele despre 2027 sunt în `preturi.js`.

O parte din valori provin din presă și trebuie confirmate în ordinele ANRE.

## Limite

- Verificările sunt orientative. O diferență nu înseamnă automat că factura este greșită.
- Tarifele oficiale sunt comparate doar la curent, pentru facturi din 2025, 2026 și 2027.
- Nu verifică energia livrată în rețea de prosumatori.

## Ai găsit o greșeală?

Deschide un „Issue” și spune ce furnizor ai și ce cifră a ieșit greșit. **Nu încărca factura și nu scrie date personale**, pentru că oricine le poate vedea.

## Licență

[MIT](LICENSE), © 2026 Avram Antonella. PDF.js, din `vendor/`, are licența Apache 2.0.
