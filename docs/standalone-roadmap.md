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
**Status:** `IN PROGRESS`
- Fjern Stripe, planer og grænser, `InvoiceRequest`, `UsageMonth`, prøveperiodens lukning af embeds, vandmærke, `/register`, `/pricing`, marketing-CMS, intern superadmin og ren SaaS-opsætning (Sentry, Vercel).
- Prisma-migration der dropper SaaS-tabeller og -kolonner. Køres aldrig mod den delte Neon-database.
- Første kørsel: tom database fører til `/setup` (organisationsnavn, admin-email, adgangskode). Derefter forsvinder siden, og login fører til dashboardet. Ingen åben registrering.

### Fase 2: Konfiguration i appen
**Status:** `TODO`
- Setup-guiden udvides med Mux-nøgler, offentlig URL og valgfri mail.
- Indstillinger gemmes i databasen (hemmeligheder krypteret med den hemmelige nøgle fra `.env`).
- `.env` reduceres til `DATABASE_URL`, hemmelig nøgle og offentlig URL.

### Fase 3: Videoudbyder-interface
**Status:** `TODO`
- Fælles interface for upload, afspilning, undertekster og webhooks.
- Mux som første implementering, derefter direkte URL (MP4/HLS).

### Fase 4: Interne videoer
**Status:** `TODO`
- Afspilning kun på godkendte domæner.
- Kortlivede, signerede afspilningslinks.

### Fase 5: Mail
**Status:** `TODO`
- Mail bag et interface med Resend og SMTP. Appen fungerer uden mail (invitationslinks kan kopieres).

### Fase 6: White-label og embed
**Status:** `TODO`
- Organisationens branding overalt. Intet Neutralplayer-navn i offentlige flader, medmindre det er valgt.
- Embed som generisk script-embed.

### Fase 7: Installation og drift
**Status:** `TODO`
- Installérbar pakke (fx Docker Compose), migrationer ved opstart, opgraderingsvejledning, backup og dokumentation.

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
