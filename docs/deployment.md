# Mwongozo wa deployment

Mwongozo huu unaeleza jinsi ya kuendesha MpangajiLink kwenye seva ambayo tayari ina Nginx ya host. Nginx ya host ndiyo hushughulikia HTTP/HTTPS; Docker huendesha app na PostgreSQL tu. **Usianzishe Nginx ya pili kwenye Docker**: host Nginx tayari inamiliki ports 80 na 443.

## 1. Muundo wa huduma

```text
Browser
  └── mpangajilink.co.tz:80/443
        └── Nginx ya host
              └── 127.0.0.1:3000
                    └── Next.js app ya Docker
                          └── PostgreSQL ya Docker

Certbot ya host ── vyeti vya Let's Encrypt
```

Port 3000 hufungwa kwenye loopback ya seva pekee, si kwa public internet. Database hubaki ndani ya Docker network. Data ya database huhifadhiwa kwenye Docker volume `postgres_data`.

## 2. Andaa seva na DNS

- Sakinisha Docker Engine na Docker Compose v2.
- Hakikisha Nginx ya host inaendelea kufanya kazi.
- Weka A record ya `mpangajilink.co.tz` kwenye public IP ya seva.
- Weka `www.mpangajilink.co.tz` kuwa CNAME ya domain kuu, au elekeza kwenye seva hiyo hiyo.
- Hakikisha AAAA record yoyote iliyopo nayo ni sahihi; ondoa rekodi za zamani.
- Ruhusu inbound TCP ports 80 na 443 kwenye firewall ya seva na cloud provider.
- Tumia anuani ya barua pepe unayoweza kufikia kwa Certbot.

Kagua DNS kutoka seva:

```bash
getent ahosts mpangajilink.co.tz
getent ahosts www.mpangajilink.co.tz
```

## 3. Pata code na weka secrets

```bash
git clone <repository-url>
cd mpangajilink
cp .env.example .env
```

Hariri `.env`:

- `POSTGRES_PASSWORD`: password ndefu ya kipekee ya herufi na namba tu; Compose huiweka ndani ya `DATABASE_URL`.
- `NEXTAUTH_SECRET`: secret ya kipekee kwa session.
- `NIDA_ENCRYPTION_KEY`: secret nyingine tofauti, base64 ya byte 32.
- `APP_URL`: `https://mpangajilink.co.tz`.
- Jaza `SMTP_*` na `SUPPORT_EMAIL` ikiwa app itatuma email.

Tengeneza `NEXTAUTH_SECRET` na `NIDA_ENCRYPTION_KEY` kwa kuendesha amri hii mara mbili na kuweka thamani tofauti kwenye `.env`:

```bash
openssl rand -base64 32
```

Usitumie secrets za mfano kwenye uzalishaji, usishiriki `.env`, na usiiweke kwenye Git. Kwa Compose, `DATABASE_URL` hujengwa kutoka `POSTGRES_USER`, `POSTGRES_PASSWORD` na `POSTGRES_DB`; `DATABASE_URL` ya mfano ni kwa local development.

## 4. Anzisha app na database

```bash
docker compose up --build -d --remove-orphans
docker compose ps
docker compose logs -f db app
```

`--remove-orphans` huondoa kontena la zamani la Nginx ya Docker ikiwa lilitengenezwa na Compose ya awali. Haifuti database volume. `db` ikishakuwa healthy, app huendesha `prisma migrate deploy` kisha huanza Next.js.

## 5. Elekeza Nginx ya host kwenye app

Config iliyopo kwenye [`nginx/default.conf`](../nginx/default.conf) ni server block ya HTTP ya domain hizi mbili, na inatumia `proxy_pass` kwenda `127.0.0.1:3000`.

Kwenye Debian/Ubuntu, kwanza kagua kama tayari kuna server block ya domain hizi:

```bash
sudo nginx -T | grep -n "server_name"
```

Ikiwa ipo, ongeza proxy settings kwenye block hiyo badala ya kuunda block ya pili yenye domain zilezile. Ikiwa haipo, nakili server block hii kwenye `sites-available`, uiwezeshe, kisha reload Nginx. Hifadhi config nyingine zozote za Nginx—usiibadilishe config nzima ya server:

```bash
sudo cp nginx/default.conf /etc/nginx/sites-available/mpangajilink
sudo ln -s /etc/nginx/sites-available/mpangajilink /etc/nginx/sites-enabled/mpangajilink
sudo nginx -t
sudo systemctl reload nginx
```

Kama symlink tayari ipo, usiunde nyingine; hakikisha tu inaelekeza kwenye file sahihi. Kwenye distros nyingine, weka server block hii kwenye eneo la config linalotumika na Nginx ya distro hiyo.

## 6. Weka cheti cha HTTPS

Kwenye Debian/Ubuntu, sakinisha Certbot pamoja na Nginx plugin:

```bash
sudo apt update
sudo apt install certbot python3-certbot-nginx
```

Baada ya DNS kuenea na port 80 kufikika kutoka internet, omba na sakinisha cheti kwa domain zote:

```bash
sudo certbot --nginx --redirect \
  -d mpangajilink.co.tz \
  -d www.mpangajilink.co.tz
```

Fuata prompt ya Certbot kuweka email na kukubali masharti. Certbot itaongeza TLS na redirect ya HTTPS kwenye config ya host Nginx.

Hakiki:

```bash
curl -I http://mpangajilink.co.tz
curl -I https://mpangajilink.co.tz
curl -I https://www.mpangajilink.co.tz
sudo certbot renew --dry-run
```

HTTP inapaswa kuelekezwa HTTPS; HTTPS inapaswa kufika kwenye app.

## 7. Renewal na uendeshaji wa kila siku

Certbot package mara nyingi huweka systemd timer. Hakiki kama ipo na inafanya kazi:

```bash
systemctl list-timers | grep certbot
```

Ikiwa hakuna timer, weka cron kama root kwa kuendesha `sudo crontab -e`:

```cron
0 3 * * * certbot renew --quiet --deploy-hook "systemctl reload nginx"
```

Angalia hali na logs:

```bash
docker compose ps
docker compose logs -f app db
```

Baada ya kupakua mabadiliko mapya ya code:

```bash
git pull
docker compose up --build -d
```

Hifadhi database backup nje ya repository na eneo lenye ruhusa zinazofaa:

```bash
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > /secure/backup/location/mpangajilink.sql
```

`docker compose down` husimamisha app na database lakini huacha volume ikiwa salama. **Usitumie `docker compose down -v` production:** hufuta data ya database.

## 8. Kutatua matatizo ya kawaida

- **Port 80/443 tayari inatumika:** usiendeshe Nginx nyingine ndani ya Docker. Nginx ya host pekee ndiyo ifungue ports hizi; Docker app itumie `127.0.0.1:3000`.
- **Nginx inaonyesha 502:** kagua `docker compose ps` na `docker compose logs app`; hakikisha app imeanza na host port 3000 inapatikana.
- **Certbot haiwezi kuthibitisha domain:** kagua DNS ya apex na `www`, firewall, port 80, na server block ya Nginx.
- **App inashindwa kuanza:** kagua `docker compose logs app db`; hakikisha database iko healthy na secrets ziko sahihi.
