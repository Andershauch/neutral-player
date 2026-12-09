# Standalone-roadmap: Neutralplayer som installérbar udgave

Neutralplayer går fra hosted multi-tenant SaaS til en installérbar, white-label udgave, som én organisation kører selv. Arbejdet sker på branchen `standalone`. Den hostede SaaS-udgave kører uændret videre fra `main` (Vercel + Neon), og dens sidste tilstand er gemt som git-tagget `saas-final`.

`docs/saas-roadmap.md` beskriver SaaS-udgaven og er ikke source of truth for standalone-arbejdet. Det er denne fil.

## Status

- `DONE` = landet på `standalone` og verificeret (lint, typecheck, tests, build).
- `IN PROGRESS` = delvist landet.
- `TODO` = ikke startet.

## Låste beslutninger

- **Stack bevares:** Next.js, Prisma og Postgres. Ingen omskrivning.
- **Én organisation:** `Organization`-tabellen bevares med præcis én række. Multi-tenant-kolonnerne (`organizationId`) bliver stående, så vi ikke skal omskrive alle forespørgsler.
- **Videoudbyder bag et interface (senere):** Mux først, derefter direkte URL (MP4/HLS).
- **Konfiguration via setup-guide:** `.env` indeholder kun `DATABASE_URL`, en hemmelig nøgle og den offentlige URL. Alt andet (Mux-nøgler, mail osv.) sættes i appen.
- **Embed forbliver et generisk script-embed.**
- **Interne videoer:** afspilles kun på godkendte domæner og via kortlivede, signerede links. Det er ikke ægte adgangskontrol, men kræver intet ekstra login.
- **Mail er valgfri:** Resend og SMTP bag et fælles interface (senere).
- **Admin er kun på dansk** indtil videre.

## Faser

### Fase 0: Sikring af SaaS-udgaven
**Status:** `DONE`
- Annoteret tag `saas-final` på sidste SaaS-commit, pushet.
- Branch `standalone` oprettet fra tagget.
- Denne roadmap og beslutningsloggen nedenfor.

### Fase 1: Fjern SaaS-laget og første kørsel
**Status:** `DONE`
- Fjern Stripe, planer og grænser, `InvoiceRequest`, `UsageMonth`, prøveperiodens lukning af embeds, vandmærke, `/register`, `/pricing`, marketing-CMS, intern superadmin og ren SaaS-opsætning (Sentry, Vercel).
- Prisma-migration der dropper SaaS-tabeller og -kolonner. Køres aldrig mod den delte Neon-database.
- Første kørsel: tom database fører til `/setup` (organisationsnavn, admin-email, adgangskode). Derefter forsvinder siden, og login fører til dashboardet. Ingen åben registrering.
- Landet 2026-12-07:
  - Fjernet: Stripe (checkout, portal, webhook), planer og kapabiliteter, grænser på projekter/versioner/brugere/minutter, månedligt forbrug, fakturaanmodninger (EAN), prøveperiodens lukning af embeds, vandmærke, `/register`, `/setup/workspace`, `/pricing`, `/faq`, `/contact`, marketing-CMS, `/internal` og Sentry.
  - `/` sender til `/setup` ved tom database, ellers til dashboardet. `/setup` opretter organisation og første admin og findes derefter ikke længere.
  - Nye konti oprettes kun fra en invitation (på invitationssiden). Google-login lukker kun nye brugere ind, hvis de har en åben invitation.
  - Branding er altid slået til for organisationen. Aktiveringstjeklisten har nu tre trin: projekt, upload, embed.
  - Migration `20261207130000_standalone_drop_saas_layer` er genereret med `prisma migrate diff` ud fra det forrige skema. Den er destruktiv og kun til standalone-installationer.
- Verificeret 2026-12-07 mod en tom, lokal Postgres (Docker): hele migrationshistorikken kører igennem, og databasen svarer derefter præcis til skemaet. `/setup` er gennemført i browseren, og bagefter sender `/setup` til login. Upload, undertekster og transskription virker (lokalt med SaaS-udgavens Mux-nøgler fra `.env`, indtil fase 2).

### Fase 2: Videoudbyder-interface og konfiguration i appen
**Status:** `DONE` (for video; mail og offentlig URL mangler, se nedenfor)
- Fælles interface for upload, status, sletning, afspilning, undertekster og webhooks. Mux er første implementering, uden ændret adfærd.
- Mux-nøgler sættes i setup-guiden eller under Indstillinger og gemmes i databasen. Hemmeligheder krypteres med en nøgle afledt af `NEXTAUTH_SECRET`.
- Landet 2026-12-07:
  - `lib/video`: `VideoProvider` med kapabiliteter (`autoCaptions`, `signedPlayback`, `directUpload`, `webhooks`). `MuxVideoProvider` er eneste implementering. Ingen route under `app/` importerer Mux eller læser `MUX_*` direkte (tjekkes af en kontrakttest).
  - `lib/settings`: tabellen `AppSetting` (migration `20261207140000_add_app_settings`, additiv). Hemmeligheder krypteres med AES-256-GCM.
  - Rækkefølge: værdi gemt i appen, ellers miljøvariabel (`MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_WEBHOOK_SECRET`), ellers ingen. Eksisterende installationer virker derfor uændret.
  - `/admin/settings` (ejer og admin): viser hvor hver værdi kommer fra, gem, test forbindelsen og fjern gemte nøgler. Ændringer skrives i aktivitetsloggen. `/setup` har en valgfri sektion til Mux-nøgler.
- Mangler (flyttet til senere faser): mail-indstillinger (landet i fase 5) og offentlig URL i appen (fase 7). `.env` skal derfor stadig have `NEXTAUTH_URL`.
- Bemærk: skiftes `NEXTAUTH_SECRET`, kan gemte hemmeligheder ikke længere læses og skal indtastes igen.

### Fase 3: Direkte link som videokilde
**Status:** `DONE`
- En version kan bruge et link til en video, der ligger et andet sted (MP4/WebM-fil eller HLS-playliste), i stedet for en upload til Mux.
- Landet 2026-12-09:
  - Ny kolonne `Variant.sourceUrl` (migration `20261209100000_add_variant_source_url`, additiv).
  - `lib/video/direct-url.ts`: validering af links (kun http/https, ingen brugernavn/adgangskode, skal ende på `.mp4`, `.m4v`, `.webm`, `.mov` eller `.m3u8`) og `getVariantVideoSource`, som afgør om en version afspilles fra Mux eller et link.
  - Projekteditoren: feltet "Link til video" står ved siden af uploaderen. Uden Mux-nøgler vises kun linkfeltet. Et link kan fjernes igen. Ændringer skrives i aktivitetsloggen (`TILFOEJ_VIDEOLINK`, `FJERN_VIDEOLINK`).
  - Embed og preview afspiller linket med samme afspiller (`<mux-video src>`), uden Mux Data-sporing.
  - Undertekster til link-versioner: kun egne .vtt-filer. Automatiske undertekster kræver en upload.
  - Dashboard, projektliste og aktiveringstjeklisten tæller link-versioner som "video klar".
- Begrænsninger:
  - Serveren henter aldrig linket (det kan ligge på et intranet, og det undgår SSRF). Et dødt link opdages først, når videoen afspilles.
  - HLS-links kræver, at serveren sender CORS-headere. MP4-filer afspilles også uden.
  - Ingen automatisk thumbnail eller varighed. Posterframe kan uploades manuelt.

### Fase 4: Interne videoer
**Status:** `DONE`
- Afspilning kun på godkendte domæner.
- Kortlivede, signerede afspilningslinks.
- Landet 2026-12-09:
  - Nyt felt `Embed.isInternal` og `Variant.muxSignedPlaybackId` (migration `20261209120000_internal_embeds`, additiv).
  - Projekteditoren, afsnittet "Tilladte domæner": afkrydsning "Intern video". Kræver mindst ét domæne; `*` tæller ikke. Skift skrives i aktivitetsloggen (`GOER_PROJEKT_INTERNT`, `GOER_PROJEKT_OFFENTLIGT`).
  - `lib/embed-access.ts`: domænetjekket er flyttet ud af embed-siden. For interne projekter ignoreres `*`, og en forespørgsel uden Origin/Referer afvises, medmindre den kommer fra appen selv (admin-preview). Offentlige projekter opfører sig som før.
  - Mux-versioner: når et projekt bliver internt, får hver uploadet video et signeret afspilnings-id hos Mux, og det offentlige id udskiftes med et nyt, så gamle delte links holder op med at virke. Embed-siden får kun det signerede id og et token, der udløber efter 2 timer. Nye uploads i et internt projekt får det signerede id første gang, embedden vises.
  - Link-versioner: embed-siden får `/api/play/<id>/video.mp4?exp=…&sig=…` (HMAC, nøgle afledt af `NEXTAUTH_SECRET`, gyldig i 2 timer), som viderestiller til det rigtige link. Det rigtige link står aldrig i embed-siden.
  - Indstillinger: ny boks "Signeringsnøgle til Mux". Nøglen kan oprettes automatisk hos Mux (kræver rettigheden System på tokenet) eller indsættes manuelt. Den private nøgle gemmes krypteret. Fallback: `MUX_SIGNING_KEY` og `MUX_PRIVATE_KEY` i `.env`.
  - Kan en version ikke signeres (fx ingen signeringsnøgle), udelades den fra den interne embed i stedet for at blive afspillet ubeskyttet.
- Begrænsninger (bevidste, jf. låst beslutning: ikke ægte adgangskontrol):
  - Origin/Referer kan forfalskes uden for en browser. Tjekket stopper, at embed-koden virker på andre sites, ikke en målrettet person.
  - Et link-videos rigtige adresse ses af browseren efter viderestillingen og kan deles derfra. Kun Mux-videoer er reelt beskyttet af udløbende tokens.
  - Undertekster (.vtt) og tekstversionen hentes stadig uden signatur, når man kender versionens id.
  - Ingen `frame-ancestors`-header endnu; det kræver et opslag i databasen i proxyen.
  - Det offentlige Mux-id bruges stadig i admin (preview og thumbnails); det vises aldrig i embedden for interne projekter.
  - Ikke testet mod rigtig Mux i e2e (kun enhedstest af token-signeringen). Bør prøves manuelt med en rigtig signeringsnøgle.

### Fase 5: Mail
**Status:** `DONE`
- Mail bag et interface med Resend og SMTP. Appen fungerer uden mail (invitationslinks kan kopieres).
- Landet 2026-12-09:
  - `lib/mail`: `MailTransport` med `ResendMailTransport` (HTTP-API) og `SmtpMailTransport` (nodemailer 7, samme hovedversion som next-auth forventer). `sendMail` kaster aldrig: uden opsætning eller ved fejl returnerer den `not-configured` eller `provider-error`, og kalderen viser et link i stedet.
  - Indstillinger: ny boks "Mail (valgfrit)" med udbyder (ingen, SMTP, Resend), afsender, Resend-nøgle eller SMTP-server, port, TLS, brugernavn og adgangskode. Resend-nøgle og SMTP-adgangskode gemmes krypteret. Knap til at sende en testmail, som viser udbyderens fejl. Ændringer skrives i aktivitetsloggen.
  - Setup-guiden har en valgfri sektion "Mail (valgfrit)" med de samme felter.
  - Fallback til miljøvariabler, når intet er gemt i appen: `RESEND_API_KEY`, eller `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`. Afsender fra `MAIL_FROM` eller den gamle `INVITE_FROM_EMAIL`. Indstillingerne læses som et samlet sæt, så en værdi fra appen aldrig blandes med en fra `.env`.
  - Invitationer: når mailen ikke sendes, siger appen hvorfor (ikke sat op eller fejl hos udbyderen) og viser invitationslinket til kopiering.
  - `VERIFY_FROM_EMAIL` bruges ikke længere; bekræftelsesmails bruger samme afsender som resten.
- Automatiske tests sender aldrig rigtig mail: enhedstests bruger en falsk `fetch` og nodemailers `jsonTransport`, og e2e-testen peger SMTP på en lukket lokal port.

### Fase 6: White-label og embed
**Status:** `DONE`
- Organisationens branding overalt. Intet Neutralplayer-navn i offentlige flader, medmindre det er valgt.
- Embed som generisk script-embed.
- Landet 2026-12-09:
  - `lib/branding.ts` henter installationens navn (den første organisation) og valget om produktnavnet. Root-layoutet giver det videre via `BrandingProvider`, så login, admin-login, bekræft e-mail, sidebjælken og den offentlige topbjælke viser organisationens navn i stedet for "Neutral".
  - Sidetitler og meta: titlen er organisationens navn (undersider: "Side · Navn"), beskrivelsen er "Video fra Navn". Før `/setup` bruges "Video".
  - Faneikon: `app/icon.tsx` tegner organisationens forbogstav i dens primære temafarve. Next.js' standard-favicon er fjernet.
  - Ny boks "Produktnavn" under Indstillinger: `Vis "Drevet af Neutralplayer"` (fra som standard). Slået til viser de offentlige sider (login, invitation, setup m.fl.) en lille linje nederst. Ændringen skrives i aktivitetsloggen.
  - Embed: `embed-resize.js` og afspilleren bruger nu de generiske beskeder `video-embed:height`, `video-embed:resize-active` og `video-embed:parent-ready`. Afspilleren og scriptet tager stadig imod de gamle `neutralplayer:`-navne, så værtssider med en gammel kopi af scriptet i cache ikke går i stykker. Embed-koden er uændret: en iframe og, hvis der er en tekstversion, et valgfrit script.
  - "Fejl" i stedet for produktnavnet på den globale fejlside.
- Bevidst ikke ændret:
  - De interne nøgle-etiketter `neutralplayer:app-settings:v1` (kryptering af indstillinger) og `neutralplayer:playback-link:v1` (signerede links). Ændres de, kan gemte hemmeligheder ikke længere læses, og udstedte links bliver ugyldige. De ses aldrig af brugere.
  - Repo- og pakkenavnet `neutral-player` og CSS-klassepræfikset `np-` (ikke synlige for brugere).
- Begrænsninger:
  - Der er ingen logo-upload: kun organisationens navn, farver og forbogstavet i faneikonet bruges. Navnet kan i dag ikke ændres efter `/setup` fra admin. Begge er noteret som opgaver nedenfor.

### Fase 7: Installation og drift
**Status:** `DONE`
- Installérbar pakke (fx Docker Compose), migrationer ved opstart, opgraderingsvejledning, backup og dokumentation.
- Landet 2026-12-09:
  - `Dockerfile` (Node 22, Next.js `output: "standalone"` via `NEXT_OUTPUT=standalone`, kører som ikke-root). `docker/entrypoint.sh` kører `prisma migrate deploy` ved hver start og starter derefter appen.
  - `docker-compose.yml`: `app`, `db` (Postgres 16), `backup` og `caddy` (automatisk HTTPS for `DOMAIN`). `docker-compose.coolify.yml` er den samme uden Caddy, til Coolify.
  - `.env.example` med kun `DOMAIN`, `POSTGRES_PASSWORD` og `NEXTAUTH_SECRET` (plus valgfri backup-tid, antal dage og tidszone). `PUBLIC_URL` kan overskrive `https://DOMAIN`.
  - Backup: `docker/backup` tager `pg_dump` hver nat (standard kl. 2, dansk tid) til `./backups` og sletter kopier ældre end 14 dage. Første kopi tages ved start. `docker compose exec backup backup.sh now` tager en ekstra.
  - `GET /api/health` svarer `{"status":"ok"}`, når appen kan nå databasen. Bruges af Dockers healthcheck.
  - `docs/installation.md`: vejledning på dansk til en ny Hetzner-server (server, firewall, DNS, Docker, `.env`, første opsætning, Mux-webhook, mail, backup og gendannelse, opdatering, fejlfinding, Coolify).
  - Afprøvet lokalt med `docker compose` under et separat projektnavn og andre porte, på tomme volumes: build, migrationer fra bunden, HTTPS via Caddy, `/setup` til admin, backup, sletning af gamle kopier og gendannelse.
- Afprøvet 2026-12-09 på en Hetzner-server med Coolify (`docker-compose.coolify.yml`, branch `standalone`): build, migrationer, Let's Encrypt-certifikat via Coolifys proxy, `/api/health`, `/setup`, redeploy uden datatab og Mux-upload (bekræftet af Anders). Ikke afprøvet: den rene server-udgave med Caddy på en rigtig server. Images bygges på serveren; de lægges ikke i et registry.

## Opgaver uden for faserne

Tages op, når planen giver plads. Står ikke i vejen for faserne ovenfor.

- `TODO` **Kun egne .vtt-undertekster (ingen automatiske):** de auto-genererede undertekster fra Mux virker ikke godt nok. Fjern muligheden for at generere undertekster, så der udelukkende bruges uploadede .vtt-filer. Omfatter knappen "Generér undertekster" i `VariantSubtitlesPanel`, `POST /api/variants/[id]/subtitles` og `requestAutoCaptions` i `lib/video`. Beslut hvad der skal ske med eksisterende auto-genererede spor (beholde, skjule eller slette). Noteret 2026-12-09.
- `TODO` **Logo-upload:** admin skal kunne uploade organisationens logo, som vises i stedet for navnet i topbjælken, på login og i sidebjælken (og evt. som faneikon). Kræver et sted at gemme filen i en selvhostet installation. Noteret 2026-12-09.
- `TODO` **Skift organisationens navn:** admin skal kunne ændre navnet efter `/setup` (i dag sættes det kun dér). Navnet bruges i sidetitler, faneikon og topbjælke, så de skal opdateres med det samme. Noteret 2026-12-09.

- `DONE` **WCAG 2.1 AA-gennemgang (første runde):** afspiller, offentlige sider og admin er gennemgået, og klare fejl er rettet (kontrast, labels, synligt fokus, tastatur i menuer, label i navn, sidetitler, statusbeskeder). Automatiske axe-tests ligger i `tests/e2e/accessibility.spec.ts`. Rapport, åbne punkter og udkast til tilgængelighedserklæring: `docs/wcag-gennemgang.md`. Afventer beslutning om kontrastadvarsel vs. blokering og sprogknappernes navne, samt test med skærmlæser. 2026-12-09.

## Beslutningslog

Én linje pr. beslutning, nyeste nederst.

- 2026-12-07: Standalone-udgaven udvikles på branchen `standalone`; SaaS-udgaven kører videre fra `main` og er tagget `saas-final`.
- 2026-12-07: Stack (Next.js, Prisma, Postgres) bevares.
- 2026-12-07: `Organization` bevares med præcis én række; `organizationId`-kolonner bliver stående.
- 2026-12-07: Videoudbyder kommer bag et interface senere: Mux først, derefter direkte URL (MP4/HLS).
- 2026-12-07: Konfiguration sker i en setup-guide; `.env` indeholder kun `DATABASE_URL`, hemmelig nøgle og offentlig URL.
- 2026-12-07: Embed forbliver et generisk script-embed.
- 2026-12-07: Interne videoer beskyttes med godkendte domæner og kortlivede, signerede links (ikke ægte adgangskontrol).
- 2026-12-07: Mail er valgfri; Resend og SMTP kommer bag et interface senere.
- 2026-12-07: Admin er kun på dansk indtil videre.
- 2026-12-07: Ingen åben registrering. Nye konti oprettes kun via `/setup` (første admin) eller fra en invitation.
- 2026-12-07: Sentry fjernes; en selvhostet installation sender ikke fejl til vores Sentry.
- 2026-12-07: Organisationens branding er altid slået til (ingen plan-gate).
- 2026-12-07: Videoudbyder-interfacet kom i fase 2 (før direkte URL), fordi indstillingerne skulle have et sted at bo.
- 2026-12-07: Indstillinger gemmes i tabellen `AppSetting`; hemmeligheder krypteres med en nøgle afledt af `NEXTAUTH_SECRET` (ingen ekstra nøgle i `.env`).
- 2026-12-07: Værdier gemt i appen vinder over miljøvariabler; miljøvariabler bruges som fallback.
- 2026-12-09: Direkte link er en videokilde pr. version (`Variant.sourceUrl`), ikke en ny `VideoProvider`: der er intet at uploade eller behandle, så provider-interfacet forbliver for uploadede videoer.
- 2026-12-09: Serveren henter aldrig et videolink; det valideres kun på form og filendelse.
- 2026-12-09: Automatiske undertekster skal udfases; kun uploadede .vtt-filer (opgave noteret, ikke lavet).
- 2026-12-09: Interne videoer: `Embed.isInternal`. Domænetjekket er strengt for interne projekter (ingen `*`, ingen manglende Referer).
- 2026-12-09: Signerede links: Mux-signerede afspilnings-id'er med 2-timers tokens; link-versioner via en HMAC-signeret viderestilling. Det offentlige Mux-id roteres, når et projekt bliver internt.
- 2026-12-09: Mux-signeringsnøglen er en indstilling for sig (oprettes automatisk eller indsættes) og fjernes ikke sammen med Mux-tokenet.
- 2026-12-09: Mail: Resend via HTTP-API og SMTP via nodemailer 7 bag `lib/mail`. Mailindstillinger løses som et samlet sæt (app eller `.env`, aldrig blandet). Uden mail viser invitationer et link.
- 2026-12-09: Produktnavnet vises kun, hvis en admin slår "Drevet af Neutralplayer" til; som standard er alt white-label.
- 2026-12-09: Embed-beskeder hedder `video-embed:*`; de gamle `neutralplayer:*` accepteres fortsat for bagudkompatibilitet.
- 2026-12-09: Upload af logo og ændring af organisationens navn efter opsætning laves senere (noteret som opgaver).
- 2026-12-09: Installationen bygger sit image på serveren (`docker compose up -d --build`); der udgives ikke images til et registry indtil videre.
- 2026-12-09: Migrationer køres automatisk ved hver start af app-containeren.
- 2026-12-09: Backup er `pg_dump` til en mappe på serveren; kopier uden for serveren er driftens ansvar (beskrevet i installationsvejledningen).
- 2026-12-09: Automatiske WCAG-tests (axe-core) er en del af e2e-suiten og fejler ved alvorlige og kritiske fejl.
- 2026-12-09: Afspillerens aktive knapper og menupunkter er hvide med mørkt indhold uanset kundens farver, så kontrasten ikke afhænger af branding.
- 2026-12-09: Synstolkning (WCAG 1.2.5) løses i indholdet: speaken siger alt væsentligt, og tekst på skærmen er kun grafisk støtte. Der bygges ikke et særskilt synstolket lydspor.
- 2026-12-09: Kundens farver med for lav kontrast (under 4,5:1 for tekst, 3:1 for afspil-ikonet) afvises: editoren kan ikke gemme eller udgive dem, og serveren afviser dem også. Gemte temaer ændres ikke; en gammel kladde med for lav kontrast kan ikke udgives.
- 2026-12-09: Sprogknapperne i afspilleren viser sprogets eget navn (Dansk, English, Українська, العربية) i stedet for en kode. På smalle skærme brydes de over flere linjer.
