# WCAG 2.1 AA-gennemgang

Gennemgået 2026-12-09 på branchen `standalone`.

Gennemgangen dækker afspilleren i embed (den del, borgerne ser), de offentlige sider (opsætning, login, invitation, fejlsider) og de vigtigste admin-sider. Afspilleren og de offentlige sider havde første prioritet.

Det er en selvevaluering lavet af en udvikler. Den erstatter ikke en test med rigtige hjælpemidler; se afsnittet "Det mangler at blive testet".

## Sådan er der testet

1. **Automatisk scanning med axe-core** (`tests/e2e/accessibility.spec.ts`). Den kører med resten af e2e-testene og fejler ved alvorlige ("serious") og kritiske fejl efter WCAG 2.0/2.1 A og AA. Den scanner:
   - embed med to sprog, uploadede undertekster og tekstversion, både med lukkede menuer, med undertekst- og hastighedsmenuen åben og med tekstversionen foldet ud
   - `/login`, `/admin/login`, `/unauthorized`, en side der ikke findes, og en invitation
   - admin: oversigt, projekter, et projekt, team, indstillinger, profil og branding
   - `/setup` er scannet én gang for sig på en tom database (Docker), fordi siden kun findes, før installationen er sat op.
2. **Tastaturtest i samme fil**:
   - Esc lukker en menu i afspilleren og sætter fokus tilbage på knappen.
   - Sprogknapperne kommer frem igen, når de får tastaturfokus, efter at de er gledet ud af billedet.
   - Branding-editoren viser fejlen og spærrer "Gem kladde" og "Udgiv" ved en farve med for lav kontrast, og serveren afviser samme farver.
   - Ved 320 px bredde og ni sprog ligger alle sprogknapper inden for skærmen, de har rigtig `lang` og `dir`, og de kan nås og vælges med tastaturet.
3. **Manuel kodegennemgang** af afspilleren (`components/player/*`) og embed-siden mod de kendte kriterier for videoafspillere.

axe finder typisk omkring en tredjedel af de mulige WCAG-fejl. Resten kræver menneskelig vurdering.

## Resultat pr. kriterium

Status:
- **Rettet**: fejlen fandtes og er rettet i denne runde.
- **Opfyldt**: ingen fejl fundet.
- **Åbent**: kendt fejl, som ikke er rettet.
- **Ikke testet**: kræver manuel test.

| Kriterium | Status | Bemærkning |
|---|---|---|
| 1.1.1 Ikke-tekstindhold | Rettet | Ikonknappen "slet projekt" og krydset i embed-kode-vinduet manglede navn. Alle afspillerens knapper har navne. |
| 1.2.1 Kun lyd / kun video | Opfyldt | Afhænger af indholdet. Tekstversionen kan bruges som alternativ. |
| 1.2.2 Undertekster | Opfyldt (teknisk) | Uploadede .vtt-filer vises og kan vælges i afspilleren. Det er kundens ansvar at uploade dem. Automatisk genererede undertekster er ikke præcise nok til at opfylde kravet; de udfases (opgave i roadmappen). |
| 1.2.3 Synstolkning eller alternativ (A) | Opfyldt, hvis kunden laver tekstversion | Tekstversionen har både tale og beskrivelser af det visuelle ("visual"-blokke). |
| 1.2.5 Synstolkning (AA) | Kræver vurdering pr. video | Ifølge W3C's forklaring til kriteriet ("Understanding SC 1.2.5") kræves der ingen synstolkning, når al væsentlig information i billedet allerede findes i lyden. Videoerne laves, så speaken siger alt væsentligt, og tekst på skærmen kun er grafisk støtte. Så er kriteriet opfyldt uden et særskilt lydspor (beslutning 2026-12-09). Viser en video noget vigtigt, som ikke bliver sagt, skal der laves en synstolket udgave, som kan uploades som ekstra version (fx "Dansk – synstolket"). |
| 1.3.1 Information og relationer | Rettet | Felter uden koblet label: login (e-mail, adgangskode), tilføj medlem (e-mail, rolle), opret projekt, ny version (sprog, titel), rollevælger, sprog pr. version, embed-kodefeltet og farvefelterne i branding. |
| 1.3.5 Identificer inputformål | Rettet | Login har nu `autocomplete="email"` og `current-password`. Opsætningen havde det allerede. |
| 1.4.1 Brug af farve | Rettet | Det valgte punkt i afspillerens menuer vises nu også med et flueben, ikke kun med farve. |
| 1.4.2 Lydstyring | Opfyldt | Video starter aldrig af sig selv. |
| 1.4.3 Kontrast (minimum) | Rettet | Cirka 80 steder med lysegrå (`gray-400`/`gray-300`), blå (`blue-500`) og rød (`red-400`/`red-500`) tekst er gjort mørkere, så de har mindst 4,5:1. I afspilleren havde det valgte menupunkt hvid tekst på standardtemaets lyseblå (2,4:1). Det er nu sort på hvidt, uanset kundens farver. Sprogknapperne har fået mørkere baggrund, men ligger stadig oven på videoen, så kontrasten afhænger af billedet. |
| 1.4.3 / 1.4.11 Kundens egne farver | Rettet | Farver med for lav kontrast kan ikke gemmes eller udgives (beslutning 2026-12-09). Editoren viser, hvilket par der fejler, og det målte forhold, fx "Hvid tekst på knapper (Primary): 2,33:1 (skal være mindst 4,5:1)". Serveren afviser de samme farver, så reglen ikke kan omgås. Temaer, der allerede er udgivet, ændres ikke automatisk, men en kladde med for lav kontrast kan ikke udgives. |
| 1.4.4 Ændring af tekststørrelse | Opfyldt / ikke testet manuelt | Zoom er ikke spærret (`viewport` uden `maximum-scale`). Er ikke prøvet ved 200 %. |
| 1.4.10 Reflow | Delvist testet | Afspilleren er testet automatisk ved 320 px med ni sprog: sprogknapperne brydes over flere linjer og går ikke ud over kanten. Resten af siderne er ikke prøvet ved 400 % zoom. |
| 1.4.11 Ikke-tekst-kontrast | Rettet | Afspillerens aktive undertekstknap var hvidt ikon på lyseblå. Den er nu hvid med mørkt ikon. Grå ikonknapper i admin er gjort mørkere. |
| 1.4.12 Tekstafstand | Ikke testet | |
| 1.4.13 Indhold ved hover eller fokus | Rettet | Navneboblen ved sprogknapperne er fjernet, fordi knapperne nu selv viser sprogets navn. |
| 2.1.1 Tastatur | Rettet | Alle afspillerens funktioner er almindelige knapper og skydere. Menuerne lå før knappen i tabrækkefølgen, så Tab sprang dem over; nu kommer man fra knappen direkte ind i valgene. Rækkefølgen af versioner i admin kan ændres med tastaturet (dnd-kit KeyboardSensor). |
| 2.1.2 Ingen tastaturfælde | Opfyldt | Fokus kan forlade iframen. Fuldskærm lukkes med Esc. |
| 2.1.4 Tegngenveje | Opfyldt | Genvejene k, m, f og c virker kun, når afspilleren har fokus. |
| 2.2.2 Pause, stop, skjul | Opfyldt | Kontrollerne glider ud efter 3 sekunder, men det er ikke bevægeligt indhold i kriteriets forstand. |
| 2.4.2 Sidetitel | Rettet | Alle sider hed før det samme (organisationens navn). Nu har hver side sin egen titel, fx "Log ind · Halsnæs Kommune". |
| 2.4.3 Fokusrækkefølge | Rettet | Se 2.1.1 om menuerne. |
| 2.4.7 Synligt fokus | Rettet | Afspillerens ramme havde `outline: none` uden erstatning. Den store afspil-knap, sprogknapperne og menupunkterne havde ingen fokusmarkering. Kontrollerne og sprogknapperne kunne have fokus, mens de var usynlige; nu kommer de frem, når de får fokus, og bliver, så længe fokus er der. Slet-version-knappen i admin var kun synlig ved musen, og farvefelterne i branding havde ingen fokusmarkering. |
| 2.5.3 Label i navn | Rettet | Hastighedsknappen viser "1x", men hed "Afspilningshastighed"; nu "Afspilningshastighed 1x". Sprogknapperne viste en kode ("DA", "UK"). Nu viser de sprogets eget navn ("Dansk", "Українська"), og det synlige navn er også knappens navn (beslutning 2026-12-09). |
| 3.1.1 Sidens sprog | Opfyldt | `lang="da"` på alle sider. |
| 3.1.2 Sprog i dele | Rettet | Sprogknapper og tekstversion havde `lang`; nu har undertekstvalgene i menuen det også. Sprogknapperne har `dir="rtl"` for arabisk og farsi. Grønlandsk gemmes som "gl" i editoren, men knappen får den korrekte kode `lang="kl"`. |
| 3.3.1 / 3.3.2 Fejl og instruktioner | Ikke gennemgået i dybden | Formularerne har labels og viser fejl som tekst. Fejlbeskederne er ikke koblet til felterne med `aria-describedby`. |
| 4.1.2 Navn, rolle, værdi | Rettet | Afspillerens menuer brugte `role="menu"` uden piletaster, hvilket lover skærmlæseren en adfærd, der ikke findes. De er nu grupper af knapper med `aria-pressed`. Skyderne til spoling og lydstyrke læser nu tid ("1:03 af 5:20") og procent i stedet for rå tal. |
| 4.1.3 Statusbeskeder | Rettet | "Skifter variant..." og "Videoen kunne ikke afspilles" bliver nu læst op (`role="status"`). |

Andre åbne fund i admin (ikke borgerrettet):
- Vinduet "Embed-kode" i projektlisten er ikke en rigtig dialog. Det mangler `role="dialog"`, og fokus flyttes ikke ind i vinduet og tilbage igen, når det lukkes.
- Mange små overskrifter er skrevet med store bogstaver via CSS. Det er ikke en WCAG-fejl, men det gør teksten sværere at læse.

## Det mangler at blive testet

Dette kan automatiske tests ikke afgøre. Det bør gøres af et menneske, gerne med en, der bruger hjælpemidlerne til daglig:

- Skærmlæser:
  - NVDA med Firefox eller Chrome på Windows
  - VoiceOver på macOS og iPhone
  - TalkBack på Android
  - Gennemgå: start af video, spoling, undertekster, sprogskift og tekstversion.
- Afspilleren indlejret på en rigtig side (iframe), kun med tastatur.
- Zoom til 200 % og 400 %. Smal skærm (320 px) er kun testet automatisk for afspilleren.
- Windows' høj kontrast-tilstand.
- Undertekster med en rigtig video: placering, læsbarhed og at de ikke dækkes af kontrollerne.
- Testene kører med en video, der aldrig indlæses. Afspillerens tilstand under afspilning er kun gennemgået i koden.

## Udkast: hvad en tilgængelighedserklæring skal indeholde

Offentlige myndigheder skal offentliggøre en tilgængelighedserklæring for deres websteder (webtilgængelighedsloven). I Danmark laves den normalt i Digitaliseringsstyrelsens værktøj på was.digst.dk. Erklæringen gælder kundens websted; videoafspilleren er en del af det. Vi kan levere grundlaget, og kommunen skal selv udfylde og offentliggøre erklæringen.

Indhold, som vi kan levere til kunden:

- **Overholdelse:** "Delvist i overensstemmelse med WCAG 2.1 AA", indtil punkterne under "Det mangler at blive testet" er afklaret.
- **Synstolkning:** videoerne er lavet, så speaken siger alt væsentligt, og tekst på skærmen kun er grafisk støtte. Derfor er der ikke behov for et særskilt synstolket lydspor (1.2.5). Det er en forudsætning, kommunen skal holde fast i, når der laves nye videoer.
- **Ikke-tilgængeligt indhold:**
  - videoer, hvor billedet viser noget vigtigt, som speaken ikke siger, og som ikke er synstolket (1.2.5)
  - videoer uden uploadede undertekster (1.2.2), hvis kunden har nogen
- **Metode:** selvevaluering med automatisk test (axe-core) og manuel gennemgang, dato 2026-12-09.
- **Kundens egne punkter:** kontaktoplysninger til tilgængelighedshenvendelser, en feedbackmulighed og et link til klageadgangen hos Digitaliseringsstyrelsen.
- **Dato** for erklæringen og for seneste gennemgang. Erklæringen skal opdateres, når der rettes noget.
