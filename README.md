# Eesti valimiste mudel

Interaktiivne veebileht Riigikogu, kohalike omavalitsuste volikogude ja Euroopa Parlamendi valimiste tulemuste uurimiseks ja modelleerimiseks. Mudel jaotab mandaadid seaduse järgi, näitab iga valitud liikme asendusliikmeid õiges järjekorras ja iga kandidaadi kandideerimise ajalugu kõigil valimistel. Hääli saab muuta, uusi valimisi lisada ja vahetulemusi salvestada.

**Ava mudel:** https://hallkass.github.io/riigikogu-valimised/

## Lehed

- **Avaleht** – viimaste valimiste kokkuvõte (Riigikogu, kohalikud, Europarlament), kandidaadiotsing ja kiirlingid.
- **Riigikogu** – valimised 1992–2023: kandidaatide hääled ringkonniti, isiku-, ringkonna- ja kompensatsioonimandaadid, süvavaade erakond → ringkond → kandidaat → omavalitsus → jaoskond (2023), paber- ja e-hääled, asendusliikmed ja volituste peatumise simulatsioon, kogu arvutuskäik.
- **Kohalikud** – kohaliku omavalitsuse volikogude valimised 1993–2025:
  - kogu Eesti: erakondade, valimisliitude ja üksikkandidaatide hääled ja kohad kokku, volikogude arv ja enamused; erakonna tulemused omavalitsuste kaupa;
  - omavalitsus: volikogu koosseis poolringina, nimekirjade hääled ja mandaadid (isiku-, nimekirja-, Tallinnas ringkonna- ja kompensatsioonimandaadid), ringkonnad, kandidaadid, d’Hondti võrdlusarvud, lisamandaatide tabel ja asendusliikmed;
  - kandidaat: hääled jaoskondade kaupa (kui avaandmetes olemas), asendusliikmete järjekord ja kandideerimise ajalugu.
- **Europarlament** – Euroopa Parlamendi valimised 2004–2024: d’Hondti jaotus, kandidaatide ümberreastamine häälte järgi, asendusliikmed, lisamandaatide tabel, tulemused omavalitsuste ja maakondade kaupa ning kandidaadi hääled piirkonniti. 2009. aasta suletud nimekirjad on arvestatud.
- **Kandidaadid** – iga kandidaadi kõik kandideerimised ajalises järjekorras kõigil valimistel; filtreerimine valimiste liigi järgi. Iga kandideerimise juures nimekiri, piirkond, koht nimekirjas, hääled, koht oma nimekirja kandidaatide seas ja osakaalud ning ringkonna võrdlus (iga nimekirja 7 enim hääli saanut).
- **Rahastamine** – erakondade rahastamine Erakondade Rahastamise Järelevalve Komisjoni (ERJK) aruannete järgi:
  - erakondade tulud (riigitoetus, annetused, liikmemaksud, muud laekumised) ja kulud (reklaam, tööjõud, majandamine jm) aastate ja kvartalite kaupa, aastate graafik ning suurimad annetajad;
  - valimiskampaaniad 2013–2025: iga erakonna, valimisliidu ja üksikkandidaadi kampaania tulud ja kulud, kululiigid, suurimad makse saajad, kulud kandidaatide kaupa ning seos valimistulemusega (hääled, kohad, kulu hääle kohta); vaade „Kõik valimised“ võrdleb erakondade kampaaniakulusid ja kulu hääle kohta läbi valimiste (valimiste liigi järgi, vaikimisi Riigikogu);
  - annetajad: otsing ja edetabel aasta ja erakonna kaupa, iga annetaja annetused.
- Kandidaadi juures (kandidaadi kaardil ja ajaloos) on tema **annetused erakondadele**, kampaaniakulud ja -tulud valimiste kaupa ning soovi korral liikmemaksud. Isik seotakse ERJK andmetega nime ja sünniaja järgi.
- Kandidaadi juures on ka **erakondlik kuuluvus**: praegune liikmesus (erakond ja liikmeks astumise kuupäev Äriregistri liikmete nimekirjade järgi, uuendatakse iga päev), alates jälgimise algusest nimekirjast lahkumised ning kuuluvus iga kandideerimise ajal (ajaloo tabeli veerg „Erakonna liige“; andmed on olemas Riigikogu 2015, 2019 ja 2023, Europarlamendi 2014, 2019 ja 2024 ning kohalike 2021 ja 2025 valimiste kohta).
- **Valimised** – uued valimised olemasolevate põhjal (nt Riigikogu 2027) või failist ning salvestatud vahetulemused.

## Häälte muutmine, uued valimised ja vahetulemused

- Lehe ülaosas olev lüliti **„Muutmine“** lülitab kõik muutmise võimalused sisse või välja. Vaikimisi on see väljas: siis näitab leht tulemusi ilma muutmisnuppude ja -väljadeta. Valik jääb brauserisse meelde.
- Iga erakonna/nimekirja hääli saab muuta protsendi kaupa (samm 1%, 5% või 10%) kogu riigis, omavalitsuses või ringkonnas; muutus jaguneb kandidaatidele proportsionaalselt. Iga kandidaadi hääli saab muuta ka otse.
- **Uued valimised**: vali liik, nimi, kuupäev ja alus (olemasolevad valimised ametlike, enda muudetud või nullitud häältega, või JSON-fail). Uued valimised ilmuvad vastava lehe valikusse.
- **Vahetulemused**: iga valimise lehel nupp „Vahetulemused“ salvestab häälte hetkeseisu (nt valimisõhtul pärast iga laekunud tulemust), näitab mandaatide muutust võrreldes praegusega ja laseb seisu uuesti avada. Hääli saab sisestada ka tekstina (read `kandidaadi number;hääled`, kohalikel `EHAK-kood:number;hääled`).
- Oma valimised ja vahetulemused hoitakse ainult selles brauseris (IndexedDB); neid saab faili alla laadida ja hiljem sisse lugeda.

## Õiguslik alus

- Riigikogu: [Riigikogu valimise seadus](https://www.riigiteataja.ee/akt/RKVS) § 7, § 62, § 75, § 76 ja [Riigikogu liikme staatuse seadus](https://www.riigiteataja.ee/akt/RKLS) § 11–14. 2003–2023 kehtisid samad mandaatide jaotamise reeglid; 1995 ja 1999 kehtis 1994. aasta seadus (75% jäägi reeglit ja kompensatsioonimandaadi kandidaadi 5% nõuet polnud, ringkonnamandaadi 10% nõue oli) ning 1992 tolleaegne seadus (ka 10% nõuet polnud). Mudel kasutab iga aasta puhul tolleaegseid reegleid.
- Kohalikud: [Kohaliku omavalitsuse volikogu valimise seadus](https://www.riigiteataja.ee/akt/KOVVS) § 56 (lihtkvoot, 5% künnis omavalitsuses, nimekirjamandaadid d’Hondti meetodil isikumandaatide võrra nihutatud jagajatega), § 56¹ (Tallinn: ringkonnamandaadid lihtkvoodi täiskordade järgi ja kompensatsioonimandaadid ülelinnalise nimekirja alusel), § 69 (asendusliikmed) ja § 70 (lisamandaadid).
- Europarlament: [Euroopa Parlamendi valimise seadus](https://www.riigiteataja.ee/akt/EPVS) § 61 (d’Hondt, üksikkandidaadi võrdlusarv, ümberreastamine häälte järgi), § 73 (asendusliikmed) ja § 74 (lisamandaadid).

Kõik reeglid on lahti seletatud iga lehe vahekaardil „Reeglid“.

## Kontroll ametlike tulemustega

Iga valimise ametlike häältega annab mudel ametliku tulemuse (kes osutus valituks ja millise mandaadiga). Kontroll käivitub iga lehe vahekaardil „Kontroll“.

**Riigikogu** – kõigil üheksal valimisel 1992–2023 kattuvad 101/101 valitud liiget ja nende mandaadi liik:

| Aasta | Isiku- / ringkonna- / kompensatsioonimandaadid |
|---|---|
| 2023 | 9 / 66 / 26 |
| 2019 | 13 / 68 / 20 |
| 2015 | 13 / 66 / 22 |
| 2011 | 14 / 68 / 19 |
| 2007 | 10 / 65 / 26 |
| 2003 | 14 / 60 / 27 |
| 1999 | 11 / 44 / 46 |
| 1995 | 15 / 34 / 52 |
| 1992 | 17 / 24 / 60 |

2023. aasta kohta kontrollitakse lisaks 26/26 kompensatsioonimandaadi võrdlusarvu 4 komakoha täpsusega, 649/649 üleriigilist asendusliiget õiges järjekorras ja 43/43 ringkonna asendusliikmete nimekirja.

**Kohalikud** – omavalitsused, kus mudeli järgi valitud volikogu ühtib ametlikuga, ja valitud liikmed:

| Aasta | Omavalitsused | Valitud liikmed | Mandaadi liik | Isiku- / nimekirja- / kompensatsioonimandaadid |
|---|---|---|---|---|
| 2025 | 78 / 78 | 1684 / 1684 | 1684 / 1684 | 180 / 1476 / 28 |
| 2021 | 79 / 79 | 1717 / 1717 | 1717 / 1717 | 194 / 1496 / 27 |
| 2017 | 79 / 79 | 1729 / 1729 | 1729 / 1729 | 179 / 1519 / 31 |
| 2013 | 215 / 215 | 2951 / 2951 | 2951 / 2951 | 333 / 2593 / 25 |
| 2009 | 226 / 226 | 3076 / 3076 | 3076 / 3076 | 352 / 2701 / 23 |
| 2005 | 227 / 227 | 3111 / 3111 | 3111 / 3111 | 395 / 2716 / 0 |
| 2002 | 241 / 241 | 3273 / 3273 | 3273 / 3273 | 444 / 2829 / 0 |
| 1999 | 247 / 247 | 3355 / 3355 | 3355 / 3355 | 485 / 2870 / 0 |
| 1996 | 260 / 261 | 3452 / 3453 | 3452 / 3452 | 611 / 2809 / 0 |
| 1993 | 265 / 266 | 3519 / 3520 | 3519 / 3519 | 0 / 3520 / 0 |

1993: üks erinevus (Kihelkonna vald, kaks kandidaati võrdse häälte arvuga, ametlikult valiti nimekirjas eespool olev). 1996: üks erinevus (Ruhnu valla kordushääletamine, kaks üksikkandidaati võrdse häälte arvuga).

**Europarlament** – kõigil valimistel kattuvad valitud liikmed:

| Aasta | Mandaate | Valitud |
|---|---|---|
| 2024 | 7 | 7 / 7 |
| 2019 | 7 | 7 / 7 |
| 2014 | 6 | 6 / 6 |
| 2009 | 6 | 6 / 6 |
| 2004 | 6 | 6 / 6 |

2019. aastal jaotati Eestile 7 kohta, millest seitsmes täideti pärast Brexitit (2020); 2009. aastal olid nimekirjad suletud.


## Andmed

- Riigikogu 2023: [rk2023.valimised.ee](https://rk2023.valimised.ee/et/election-result/index.html); 2019 ja 2015: valimiste avaandmed (XML, CC BY 4.0) ja kandidaatide lehed; 2011–1992: Vabariigi Valimiskomisjoni arhiiv [vvk.ee/varasemad](http://vvk.ee/varasemad/).
- Kohalikud ja Europarlament: [opendata.valimised.ee](https://opendata.valimised.ee/api/) (KOV 2025, KOV 2021, EP 2024), valimiste avaandmete arhiiv (XML) ja Vabariigi Valimiskomisjoni varasemate valimiste arhiiv. Iga valimise allikad on lehe vahekaardil „Kontroll“.
- Isikukoodi avaandmetes ei ole, seega seotakse sama isiku kandideerimised nime ja sünniaja järgi. Ühe numbri võrra erinevad sünniajad loetakse andmeveaks, sama sünniajaga nimevariandid seotakse automaatselt ja nimevahetuse kahtlusega kandidaate pakutakse soovitusena. Sünniajata kandideerimised (eelkõige vanematel valimistel) seotakse nime järgi; kui sama nimega isikuid on mitu, saab iga valimise kandideerimise ise valida.

- Erakondade rahastamine: [ERJK](https://www.erjk.ee/et/aruanded/erakondade-tulud-ja-laekumised) kvartaliaruanded 2013–2026 (617 aruannet, 18 erakonda) ja [valimiskampaaniate aruanded](https://www.erjk.ee/et/aruanded/valimiskampaaniad) (11 valimist, 1167 aruannet), litsents CC BY 3.0. ERJK-l pole avalikku API-t ega allalaaditavat andmestikku (avaandmete portaali kirje viitab veebilehele); aruanded on loetud ükshaaval ERJK veebilehe enda JSON-otspunktidest. Andmeid uuendab automaatselt GitHub Actionsi töövoog `.github/workflows/erjk-update.yml`: iga päev kontrollitakse, kas ERJK-s on uusi aruandeid, esmaspäeviti laaditakse uuesti ka viimase aasta aruanded (parandused); kui andmed muutusid, tehakse commit ja leht uueneb.

- Erakondlik kuuluvus: [Äriregistri](https://ariregister.rik.ee/est/political_party) erakondade liikmete nimekirjad (13 erakonda, CSV). Äriregistril pole erakonnaliikmete API-t (avaandmed, REST- ja X-tee teenused hõlmavad ainult äriühinguid), seega laaditakse iga erakonna nimekiri erakonna lehe CSV-allalaadimisega. Töövoog `.github/workflows/members-update.yml` teeb seda iga päev (päringute vahel 10 sekundit) ja seob liikmed kandidaatidega nime ja sünniaja järgi. Lehel avaldatakse ainult kandideerinud isikute liikmesus; teiste kohta ainult liikmete arv erakonniti. Kui kandidaadist liige nimekirjast kaob, salvestatakse see lahkumisena. Kuuluvus valimiste ajal: avaandmete `ELECTION_CANDIDATES.xml` (RK 2023, EP 2024, KOV 2021, KOV 2025) ja kandidaatide lehed (RK 2019, EP 2019, RK 2015, EP 2014); KOV 2017 ja 2013 kohta on see ainult kandidaatide üksiklehtedel (kokku üle 20 000 lehe) ja pole laaditud; vanemate valimiste kohta need andmed puuduvad.

## Tehniline

`index.html` sisaldab rakendust ja Riigikogu andmeid; kohalike ja Euroopa Parlamendi valimiste andmed on kaustas `data/` (üks JSON-fail valimise kohta, jaoskondade jaotus eraldi failis) ja laaditakse alles siis, kui neid vaja on. Leht vajab veebiserverit (nt GitHub Pages); kohalikult avades töötab Riigikogu osa, ülejäänu jaoks käivita kaustas näiteks `python -m http.server`.

Lähtekood on kaustas `src/` (arvutusmootorid `engine.js` – Riigikogu, `engine2.js` – kohalikud ja Europarlament; kasutajaliides `app.js` ja `vm_*.js`). Lehe koostamine: `python src/build.py . data`. Mootori kontroll ametlike tulemustega: `node src/test_kovep.js data`. ERJK andmed uuenevad automaatselt (vt eespool); käsitsi: `pwsh src/erjk_fetch.ps1 -Out <kaust> -Fresh -Recent`, seejärel `python src/erjk_convert.py <kaust> data`. Liikmete nimekirjad käsitsi: `pwsh src/members_fetch.ps1 -Out <kaust>`, seejärel `python src/members_convert.py <kaust> data`; valimiste aegne kuuluvus (ühekordne): `pwsh src/memb_el_fetch.ps1 -Out <kaust>` ja `python src/memb_el.py <kaust> data`. Andmevorming on kirjeldatud failis `src/SCHEMA.md`.

## Märkus

Tegemist on mitteametliku mudeliga. Ametlikud tulemused avaldab [valimised.ee](https://www.valimised.ee).
