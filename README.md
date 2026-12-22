# MpangajiLink

Mfumo wa kusimamia nyumba za kupangisha Dar es Salaam, uliojengwa kwa Next.js App Router, TypeScript, Tailwind CSS, PostgreSQL na Prisma.

## Kuendesha kwenye kompyuta yako

```bash
npm install
npm run db:generate
npm run db:deploy
npm run dev
```

Fungua `http://localhost:3000`; utaelekezwa kwenye dashboard au ukurasa wa kuingia. Sajili mwenye nyumba kupitia `/sign-up` au `/sign-in`. Kwa build ya uzalishaji, tumia `npm run build` kisha `npm start`. `npm run typecheck` hukagua aina za TypeScript. Ukifanya `npm run build` wakati `next dev` inaendelea, anzisha upya dev server ili assets za `.next` zilingane.

## Kuendesha kwa Docker na Nginx

Kwa mtiririko kamili wa kuandaa DNS, secrets, database, Certbot, HTTPS, renewal na uendeshaji wa kila siku, fuata [mwongozo wa deployment](./docs/deployment.md).

Hakikisha Docker Engine na Docker Compose v2 zimesakinishwa. DNS ya `mpangajilink.co.tz` na `www.mpangajilink.co.tz` ielekee kwenye seva hii; ports 80 na 443 zitumike na Nginx ya host. Nakili `.env.example` kuwa `.env`, kisha weka `POSTGRES_PASSWORD`, `NEXTAUTH_SECRET` na `NIDA_ENCRYPTION_KEY` salama. Kwa `POSTGRES_PASSWORD`, tumia nenosiri lenye nguvu la herufi na namba tu ili liingie vizuri kwenye `DATABASE_URL`. `APP_URL` ya uzalishaji iwe `https://mpangajilink.co.tz`.

```bash
cp .env.example .env
docker compose up --build -d
```

Nginx ya host huproxy trafiki kwenda app ya Docker kwenye `127.0.0.1:3000`; PostgreSQL hubaki ndani ya Docker network. Kwa usanidi wa host Nginx na Certbot, pamoja na migrations, renewal na troubleshooting, fuata [mwongozo wa deployment](./docs/deployment.md).

Fungua programu kupitia `https://mpangajilink.co.tz`. Kontena la app huendesha `prisma migrate deploy` kabla ya kuanza. Data ya PostgreSQL huhifadhiwa kwenye Docker volume `postgres_data`. Tazama logi kwa `docker compose logs -f app db`; `docker compose down` husimamisha huduma bila kufuta volume.

## Kuanzisha database na backend

1. Nakili `.env.example` kuwa `.env` na weka `DATABASE_URL` ya PostgreSQL.
2. Tengeneza `NEXTAUTH_SECRET` na `NIDA_ENCRYPTION_KEY` tofauti. Endesha amri hii mara mbili na weka thamani za matokeo kwenye `.env.local`:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

   `NIDA_ENCRYPTION_KEY` lazima iwe base64 ya byte 32; usiweke thamani halisi kwenye Git.
3. Weka mipangilio ya SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) kwa barua pepe za kurejesha nenosiri, mialiko ya wapangaji na ujumbe wa msaada. Weka `SUPPORT_EMAIL` kuwa anwani rasmi ya timu ya msaada. Tumia credentials za provider wako na usiziweke kwenye Git.
4. Tengeneza Prisma Client kisha tumia migrations:

   ```bash
   npm run db:generate
   npm run db:deploy
   ```

   `npm run db:migrate -- --name <jina>` hutengeneza na kutumia migration mpya katika maendeleo ya ndani. Kwa production tumia `npm run db:deploy`.

   Migration `20261130135600_restore_rent_columns` hurejesha columns za kodi za majengo na vyumba kwenye database zilizokuwa na schema drift. Kwa kuwa thamani za awali hazikuwepo kwenye database, kodi za vyumba zilizopo hujazwa `0`; kodi sahihi huwekwa wakati wa kumsajili mpangaji kwenye chumba.

## Akaunti, roles na API

- `POST /api/auth/register` — sajili akaunti kwa jina, email na nenosiri lenye angalau herufi 12.
- `/api/auth/[...nextauth]` — kuingia na session kupitia email/nenosiri.
- `POST /api/auth/forgot-password` na `POST /api/auth/reset-password` — ombi na matumizi ya kiungo cha kubadilisha nenosiri. Jibu la ombi halithibitishi kama email imesajiliwa.
- `GET` na `POST /api/buildings`, `DELETE /api/buildings/:id` — majengo na vyumba; kufuta jengo huondoa pia vyumba, mikataba na miamala yake.
- `GET` na `POST /api/tenants`, `GET /api/tenants/:id` — wapangaji na mikataba, vikiwa vimewekewa mipaka ya mmiliki.
- `GET` na `POST /api/payments` — rekodi za kodi za kila mwezi na malipo ya awamu yanayoongeza kwenye malipo ya kipindi, kwa LANDLORD.
- `/api/invitations` na `/api/invitations/accept` — LANDLORD hutuma mwaliko kwa email; mpangaji hujiunga kupitia kiungo cha mwaliko.
- `GET /api/profile` — wasifu wa akaunti iliyoingia; `GET /api/admin/stats` — takwimu za ADMIN.

Roles zinazotumika ni `ADMIN`, `LANDLORD` na `TENANT`. Usajili wa kawaida hutengeneza akaunti ya LANDLORD; role haiwezi kuchaguliwa na mteja. Akaunti ya ADMIN inapaswa kupandishwa kwa mkono na msimamizi mwenye ruhusa ya moja kwa moja ya database baada ya usajili, kwa mfano kwa kubadilisha `User.role` ya email husika kuwa `ADMIN`. Usimpe mtumiaji role kwa kupitia public API.

API za majengo, wapangaji na malipo zinahitaji session na ruhusa inayolingana. Rekodi za landlord huchujwa kwa mmiliki aliyeingia. Namba ya NIDA huhifadhiwa ikiwa imesimbwa kwa AES-256-GCM; bila `NIDA_ENCRYPTION_KEY`, mfumo hushindwa badala ya kuhifadhi maandishi wazi.

## Vilivyopo kwenye UI

- Dashibodi ya LANDLORD iliyolindwa, inayopakia majengo, vyumba, wapangaji na malipo kutoka API; inaweza kuunda mwaliko wa mpangaji kwa email.
- Loader hutumia nembo ya MpangajiLink; dashibodi hubaki wazi wakati API inajibu na huonyesha ujumbe pamoja na kitufe cha kujaribu tena ombi la kusoma likichelewa. Mabadiliko ya majengo, vyumba, wapangaji na malipo huhifadhiwa kupitia API na PostgreSQL; vikumbusho hutokana na mikataba na malipo yaliyohifadhiwa. Usajili wa jengo hauhitaji kodi; kodi huwekwa kwa mpangaji/chumba.
- Dashibodi ya ADMIN yenye takwimu za mfumo, na ukurasa wa TENANT wa akaunti iliyounganishwa na mwaliko.
- Kurasa za kuingia, kujisajili, wasifu, kusahau/kubadilisha nenosiri, na kukubali mwaliko. Avatar ya juu hufungua popover ya akaunti yenye taarifa za mwenye nyumba, jengo linaloangaliwa, mipangilio, muonekano na kutoka. Kiungo cha Wasiliana nasi kinafungua fomu ya msaada inayotuma ujumbe kwa `SUPPORT_EMAIL`.
- Dashibodi hutoa salamu kulingana na saa ya eneo la kivinjari, na sehemu za Wapangaji/Malipo huruhusu kurekodi malipo ya awamu kwa njia ya malipo, kumbukumbu ya muamala na tarehe.
- Vikumbusho vinavyotokana na mikataba iliyohifadhiwa; ujumbe unaweza kunakiliwa au kutumwa kwa WhatsApp.

## Hali ya sasa na mipaka

Dashibodi inatumia API na inahitaji PostgreSQL, migrations, secrets na SMTP ziwe tayari. Kurekodi malipo ni ingizo la mwenye nyumba tu—hakuna uthibitishaji wa moja kwa moja wa M-Pesa, Mixx by Yas, Airtel Money au benki. WhatsApp hufunguka kupitia kiungo cha `wa.me`; hakuna SMS wala API ya ujumbe iliyounganishwa. Kabla ya uzalishaji, weka secrets kwenye secret manager, weka rate limiting kwa endpoints za umma, na kagua sera za nenosiri na ulinzi wa taarifa za mpangaji.
