# Installation på egen server

Denne vejledning viser, hvordan du sætter videoplatformen op på en ny server hos Hetzner. Du behøver ikke være udvikler. Du skal kunne kopiere kommandoer ind i et terminalvindue og rette en tekstfil.

Når du er færdig, har du:

- videoplatformen på din egen adresse, fx `https://video.eksempel.dk`, med HTTPS-certifikat, som fornyes af sig selv
- en database på samme server
- en backup af databasen hver nat, som gemmes i 14 dage
- en enkel måde at opdatere på

Regn med cirka en time første gang.

## 1. Det skal du bruge

- **En konto hos Hetzner Cloud** (console.hetzner.cloud).
- **Et domæne eller underdomæne**, som du kan oprette DNS-poster på, fx `video.eksempel.dk`.
- **Adgang til koden**, dvs. adressen på det Git-repository, du har fået udleveret, og evt. et adgangstoken.
- **En Mux-konto** (mux.com), hvis I vil uploade video. Bruger I kun direkte links til videofiler, kan I springe Mux over.
- **Valgfrit: en mailudbyder** (Resend eller en SMTP-server), hvis invitationer skal sendes som mail. Uden mail kan du kopiere invitationslinket og sende det selv.

På din egen computer skal du have et terminalvindue: "Terminal" på Mac, eller "PowerShell" på Windows.

## 2. Opret serveren

1. Log ind på Hetzner Cloud, og vælg eller opret et projekt.
2. Klik **Add Server** og vælg:
   - **Location:** en placering i EU, fx Falkenstein, Nuremberg eller Helsinki.
   - **Image:** Ubuntu 24.04.
   - **Type:** CX22 (2 vCPU, 4 GB RAM) er nok til at starte med.
   - **SSH key:** tilføj din offentlige SSH-nøgle. Har du ikke en, så skriv `ssh-keygen` i din terminal, tryk Enter til alle spørgsmål, og indsæt indholdet af filen `.ssh/id_ed25519.pub`.
   - **Backups:** slå det til. Hetzner tager så en kopi af hele serveren hver dag. Det koster lidt ekstra, men er et godt ekstra sikkerhedsnet.
3. Klik **Create & Buy now**. Skriv serverens **IPv4-adresse** ned (og IPv6, hvis du vil bruge den).

## 3. Firewall

Serveren skal kun kunne nås på de porte, platformen bruger.

1. I Hetzner Cloud: vælg **Firewalls** → **Create Firewall**.
2. Tilføj disse regler under **Inbound**:

   | Protokol | Port | Bruges til |
   |---|---|---|
   | TCP | 22 | SSH (din adgang til serveren) |
   | TCP | 80 | HTTP (kun til at hente certifikat og sende videre til HTTPS) |
   | TCP | 443 | HTTPS |
   | UDP | 443 | HTTP/3 (hurtigere HTTPS) |

3. Under **Apply to** vælger du din server. Gem.

Brug Hetzners firewall og ikke `ufw` på selve serveren: Docker går uden om `ufw`.

## 4. DNS

Hos den, der styrer jeres domæne, opretter du:

- en **A-post** for `video.eksempel.dk`, der peger på serverens IPv4-adresse
- evt. en **AAAA-post**, der peger på serverens IPv6-adresse

Det kan tage fra få minutter til et par timer, før posten virker. Du kan tjekke det fra din egen computer:

```
nslookup video.eksempel.dk
```

Svaret skal vise serverens IP-adresse. Vent med trin 8, til det gør det: certifikatet kan først hentes, når DNS peger rigtigt.

## 5. Log ind på serveren

```
ssh root@SERVERENS-IP
```

Svar `yes` første gang, du bliver spurgt.

## 6. Installér Docker

Kør dette på serveren:

```
curl -fsSL https://get.docker.com | sh
```

Tjek bagefter, at det virker:

```
docker compose version
```

## 7. Hent koden og udfyld indstillingerne

```
git clone ADRESSEN-PÅ-KODEN /opt/video
cd /opt/video
cp .env.example .env
```

Lav to lange, tilfældige værdier. Kør kommandoen to gange og gem begge svar:

```
openssl rand -hex 32
```

Åbn indstillingsfilen:

```
nano .env
```

Udfyld de tre første linjer:

- `DOMAIN=` din adresse uden `https://`, fx `video.eksempel.dk`
- `POSTGRES_PASSWORD=` den første tilfældige værdi
- `NEXTAUTH_SECRET=` den anden tilfældige værdi

Gem med `Ctrl+O` og Enter, og luk med `Ctrl+X`.

**Vigtigt:** gem en kopi af `.env` et sikkert sted, fx i jeres password-manager. `NEXTAUTH_SECRET` må aldrig ændres bagefter. Ændrer du den, kan platformen ikke længere læse de nøgler, du har gemt i den (Mux og mail).

## 8. Start platformen

```
docker compose up -d --build
```

Første gang tager det 5-10 minutter, fordi platformen bygges på serveren. Når kommandoen er færdig, kan du tjekke, at alt kører:

```
docker compose ps
```

Der skal stå fire tjenester: `app`, `db`, `backup` og `caddy`. Efter et minuts tid skal `app` og `db` stå som `healthy`.

Platformen opdaterer selv databasen, hver gang den starter. Du skal ikke køre migrationer i hånden.

## 9. Første opsætning

Åbn `https://video.eksempel.dk` i din browser. Du kommer til opsætningssiden ("Opret jeres organisation og den første administrator"), hvor du:

1. skriver organisationens navn (det vises på login-siden, i fanen og på de offentlige sider)
2. opretter den første administrator med e-mail og adgangskode
3. evt. indtaster Mux-nøgler og mailindstillinger. Det kan også gøres senere under **Indstillinger**.

Opsætningssiden kan kun bruges én gang. Bagefter logger du ind på `/login`.

## 10. Mux (video-upload)

1. I Mux: **Settings → Access Tokens → Generate new token** med rettigheden **Mux Video: Read and Write**. Kopiér Token ID og Token Secret.
2. I platformen: **Indstillinger**, boksen **Videoudbyder: Mux**. Indsæt Token ID og Token Secret, og gem.
3. I Mux: **Settings → Webhooks → Create new webhook**. Brug adressen:

   ```
   https://video.eksempel.dk/api/webhooks/mux
   ```

   Kopiér webhookens **Signing Secret**, og indsæt den i samme boks i platformen. Adressen står også dér, så du kan kopiere den.
4. Skal I have interne videoer, så tryk **Opret nøgle automatisk** i boksen **Signeringsnøgle til Mux** under Indstillinger.

## 11. Mail (valgfrit)

Under **Indstillinger**, boksen **Mail (valgfrit)**, vælger du Resend eller SMTP, udfylder felterne og trykker **Send testmail**. Uden mail virker alt stadig: når du inviterer en person, viser platformen et link, som du selv kan sende.

## 12. Backup

Databasen bliver kopieret hver nat kl. 2 (dansk tid) til mappen `/opt/video/backups` på serveren. Kopierne gemmes i 14 dage og slettes derefter af sig selv. Første kopi tages, så snart platformen starter.

Du kan ændre tidspunkt og antal dage i `.env` med `BACKUP_HOUR` og `BACKUP_RETENTION_DAYS` og så køre `docker compose up -d`.

Sådan ser du kopierne:

```
ls -lh /opt/video/backups
```

Sådan tager du en ekstra kopi med det samme, fx før en opdatering:

```
cd /opt/video
docker compose exec backup backup.sh now
```

**Gem også kopier uden for serveren.** Hvis serveren forsvinder, forsvinder kopierne i `backups` med den. Slå Hetzners Backups til (trin 2), og hent jævnligt den nyeste kopi ned. Fra din egen computer:

```
scp root@SERVERENS-IP:/opt/video/backups/db-2026-12-09_020000.dump .
```

Selve videoerne ligger hos Mux eller dér, hvor de direkte links peger hen. De er ikke en del af backuppen.

### Gendan fra en backup

Gendannelse overskriver den nuværende database med indholdet af kopien. Tag en ekstra kopi først, hvis du er i tvivl.

```
cd /opt/video
docker compose stop app
docker compose exec -T db pg_restore --clean --if-exists --no-owner -U app -d app < backups/db-2026-12-09_020000.dump
docker compose start app
```

Erstat filnavnet med den kopi, du vil gendanne. Åbn derefter platformen og tjek, at alt ser rigtigt ud.

Flytter du til en ny server, så installér som beskrevet ovenfor med den **samme** `.env`, kopiér backup-filen over i `backups`, og gendan som vist her.

## 13. Opdatering

Når der kommer en ny version:

```
cd /opt/video
docker compose exec backup backup.sh now
git pull
docker compose up -d --build
docker image prune -f
```

Platformen bygges igen, starter med den nye version og opdaterer selv databasen. Den er væk i et halvt til et helt minut, mens den genstarter.

## 14. Når noget driller

- **Se loggen:** `docker compose logs -f app` (stop med `Ctrl+C`). For certifikatet: `docker compose logs caddy`. For backup: `docker compose logs backup`.
- **Tjek om platformen kører:** åbn `https://video.eksempel.dk/api/health`. Der skal stå `{"status":"ok"}`.
- **Ingen HTTPS / certifikatfejl:** tjek, at DNS peger på serveren (trin 4), og at port 80 og 443 er åbne i firewallen (trin 3). Kør `docker compose restart caddy` bagefter.
- **Siden kan ikke nås efter genstart af serveren:** tjenesterne starter selv. Vent et minut, og kør `docker compose ps`.
- **Glemt `.env`-filen eller `NEXTAUTH_SECRET`:** brugere og videoer er der stadig, men nøglerne til Mux og mail skal indtastes igen under Indstillinger.

## Coolify i stedet for en bar server

Bruger I Coolify, er der en færdig fil til det: `docker-compose.coolify.yml`. Den er som den almindelige, men uden Caddy, fordi Coolify selv står for domæne og HTTPS.

1. Opret en ny ressource: vælg **Public Repository** (eller jeres GitHub-app, hvis repoet er privat).
2. Skriv repoets adresse med branchen til sidst, fx `https://github.com/ORG/REPO/tree/standalone`. Ved offentlige repos læser Coolify branchen ud fra adressen, og feltet Branch kan ikke ændres.
3. Vælg Build pack **Docker Compose**, Base directory `/` og Compose file `/docker-compose.coolify.yml`. Tjek at teksten øverst i compose-indholdet starter med "For Coolify".
4. Under **Add Domain**: Service `app`, Protocol `https`, Domain kun `video.eksempel.dk` (uden `https://` og uden port), Port `3000`.
5. Under **Environment Variables**: sæt `PUBLIC_URL` (fx `https://video.eksempel.dk`), `POSTGRES_PASSWORD` og `NEXTAUTH_SECRET` (lav dem med `openssl rand -hex 32`). Fjern fluebenet ved "Buildtime" (i ældre versioner "Build Variable") for de to hemmelige værdier, og lad "Runtime" være slået til.
6. Klik **Deploy**. Første gang tager det et par minutter. Fortsæt derefter fra trin 9.

Backup-filerne ligger i mappen `backups` i Coolifys mappe for ressourcen. Opdatering sker med **Redeploy** i Coolify.
