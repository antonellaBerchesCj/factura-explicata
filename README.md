# Factura pe înțelesul tău

Aplicație web gratuită care explică facturile de curent, gaze și apă și nota de plată de la bloc în cuvinte simple. Încarci PDF-ul, apeși „Generează explicația” și afli pentru ce plătești și ce merită verificat.

- **Factura rămâne la tine.** PDF-ul este citit direct în browser. Nu este trimis și nu este păstrat nicăieri.
- **Fără AI.** Cifrele sunt citite și verificate cu reguli fixe, pe care le poți vedea în cod.
- **Fără cont și fără reclame.**

> Aplicația arată ce se potrivește și ce merită întrebat. O diferență nu înseamnă automat că factura este greșită.

## Ce primești

- cât ai de plată și cât din sumă vine din facturi mai vechi
- pe ce se duc banii: energie sau apă, rețea, contribuții, servicii și TVA
- calculul refăcut rând cu rând, cu explicația fiecărui rând
- lista lucrurilor care merită verificate
- fiecare cost explicat: ce este, ce include, cum s-a calculat și ce se schimbă de la 1 ianuarie 2027
- la curent, ce crește, ce scade și ce rămâne la fel din 1 ianuarie 2027, cu diferența în lei la consumul tău și cât ar fi fost factura cu prețurile noi
- ce preț vine din contract și ce este fixat de stat

## Cum o folosești

1. Descarcă factura PDF din e-mail sau din contul tău de client.
2. Alege fișierul și apasă „Generează explicația”.
3. Compară totalul și consumul cu factura.

Nu ai PDF-ul? La curent, apasă „Nu am PDF, scriu cifrele”. Vrei doar să vezi cum arată? Apasă „Vezi un exemplu”.

## Ce verifică

| Verificare | Întrebarea la care răspunde |
| --- | --- |
| Adunarea rândurilor | Rândurile adunate dau totalul fără TVA? |
| Fiecare rând | Cantitatea înmulțită cu prețul dă valoarea scrisă? |
| TVA | Suma TVA corespunde cotei? |
| Contor | Diferența dintre indexuri este egală cu consumul facturat? |
| Citire estimată | Consumul a fost citit sau doar estimat? |
| Consum | Este mult mai mare decât anul trecut? |
| Tarife reglementate (curent) | Corespund valorilor din `tarife.js`? |
| Reducerea prin lege (gaze) | Cât scade factura prin OUG 12/2026 și acoperă reducerea tot consumul? |
| Metri cubi în kWh (gaze) | Consumul a fost transformat corect? |
| Servicii suplimentare (gaze) | Plătești și altceva în afară de gaz? |
| Contoare, persoane, cotă-parte (bloc) | Cum s-a împărțit fiecare cost și se potrivește calculul? |
| Cota de TVA (apă) | Serviciile legate de apă au altă cotă decât apa? |
| Regularizare (curent) | Aceiași kWh au fost scăzuți la prețul vechi și recalculați la cel final? |
| Rânduri repetate | Aceeași taxă apare de două ori? |
| Total de plată | Există sume vechi sau diferențe neexplicate? |

Fiecare verificare are unul dintre trei rezultate: se potrivește, merită verificat sau nu am putut verifica.

## Pornire pe calculator

Aplicația nu are nimic de instalat sau de compilat, dar are nevoie de un server local. Dacă deschizi `index.html` cu dublu clic, browserul blochează scripturile.

Cu Python instalat, rulează în folderul proiectului:

```bash
# Windows
py -m http.server 8000

# macOS și Linux
python3 -m http.server 8000
```

Apoi deschide <http://localhost:8000>.

## Publicare

Merge pe orice găzduire de site-uri statice.

**GitHub Pages:** în repo, intră la Settings → Pages. La „Source” alege „Deploy from a branch”, apoi ramura `main` și folderul `/ (root)`. Pe contul gratuit, repo-ul trebuie să fie public.

**Cloudflare Pages sau Netlify:** publică folderul fără comandă de build. Aceste servicii citesc fișierul `_headers`, care oprește pagina să trimită date către alte site-uri.

GitHub Pages ignoră `_headers`. Aplicația funcționează la fel și tot nu trimite factura, dar lipsește această protecție suplimentară. Pe serverul tău, setează manual antetele din fișier.

## Structura proiectului

```text
index.html      pagina și stilurile
aplicatie.js    interfața: încărcare și afișare
cititor.js      găsește cifrele în textul din PDF
reguli.js       calcule, verificări și explicații pentru curent
apa.js          citirea și verificarea facturilor de apă
gaz.js          citirea și verificarea facturilor de gaze
bloc.js         notele de plată de la asociația de proprietari
preturi.js      explicațiile pentru fiecare cost și schimbările din 2027
tarife.js       tarife reglementate și cote de TVA
exemplu.js      factură inventată, pentru „Vezi un exemplu”
LICENSE         licența MIT
_headers        antete de securitate pentru Cloudflare Pages și Netlify
vendor/         PDF.js 5.4.530, inclus local
```

`cititor.js` caută pe fiecare rând trei numere pentru care cantitate × preț = valoare. De aceea nu depinde de ordinea coloanelor unui anumit furnizor.

## Actualizarea tarifelor

> **Important:** o parte din valori provin din presă. Trebuie confirmate în ordinele ANRE înainte ca aplicația să fie recomandată publicului.

Valorile sunt în lei/kWh, fără TVA. Când apare un ordin nou:

1. În `tarife.js`, scurtează perioada veche dacă tariful se schimbă în timpul anului.
2. Adaugă o linie pentru perioada nouă:

   ```js
   t('cogenerare', ['2027-07-01', '2027-12-31'], 0.0130),               // valoare inventată
   t('distributie', ['2028-01-01', '2028-12-31'], 0.4000, { zona: 'deer' }), // valoare inventată
   ```

3. Păstrează liniile vechi, pentru că oamenii pot verifica și facturi mai vechi.
4. Schimbă data din `ACTUALIZAT`. Textele despre 2027 și data lor (`VERIFICAT`) sunt în `preturi.js`.

Marcajul `est: true` înseamnă estimare. Valoarea este folosită când cifrele sunt introduse manual, dar nu la verificarea tarifelor. Pentru 2027 sunt încă estimate certificatele verzi și acciza.

## Limite

- Nu citește poze, PDF-uri scanate sau PDF-uri cu parolă.
- Acceptă fișiere de cel mult 20 MB și citește primele 20 de pagini.
- La apă nu compară prețul cu o listă, pentru că tarifele diferă de la o localitate la alta.
- La gaze nu compară tarifele cu o listă ANRE. Verifică doar calculele de pe factură. Data până la care se aplică OUG 12/2026 este scrisă în `gaz.js`.
- La bloc citește notele de plată în formatul E-BLOC. A fost testată pe una reală și una inventată. Nu vede facturile primite de asociație.
- Nu verifică compensarea energiei la prosumatori.
- Tarifele de distribuție pot fi comparate doar pentru 2025, 2026 și 2027.
- La gaze a fost testată pe facturi reale E.ON, Premier Energy și ENGIE. La apă, pe o singură factură reală.
- La curent a fost testată pe facturi reale de la Enel (2023), PPC (2024), E.ON (2023), ENGIE (2025) și Premier Energy (2025) și pe o regularizare Electrica. În rest, pe PDF-uri create după structura unor facturi Electrica și Hidroelectrica. La alți furnizori pot lipsi cifre.
- Nu poate ști dacă un contor măsoară corect, dacă o plată a fost înregistrată sau dacă factura este autentică.

Aplicația oferă informații, nu consultanță juridică. Pentru neclarități, scrie întâi furnizorului. Dacă răspunsul nu te mulțumește, poți depune o petiție la [ANRE](https://spv.anre.ro/depune-petitie) pentru curent și gaze sau la [ANRSC](https://www.anrsc.ro) pentru apă. Pentru întreținere, contestă lista în scris la asociație, în cel mult 10 zile de la afișare (Legea 196/2018).

## Ai găsit o greșeală?

Deschide un „Issue” și spune ce furnizor ai, ce cifră a ieșit greșit și cum arată rândul de pe factură.

**Nu încărca factura și nu scrie numele, adresa, codul de client sau codul locului de consum (POD).** Tot ce publici aici poate fi văzut de oricine.

## Licență

Codul aplicației este distribuit sub [licența MIT](LICENSE), © 2026 Avram Antonella. PDF.js, din folderul `vendor/`, este distribuit sub licența Apache 2.0 (vezi `vendor/LICENSE.txt`).
