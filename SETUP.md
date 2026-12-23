# Setup

## Status (21 december 2026)

Al gedaan:
- GitHub-repo `casperdijkvan-lgtm/commune-app`, Pages staat op **GitHub Actions**
- Supabase-project `commune-app` (ref `bsjtcuyoksxtanewoxfl`), database ingericht
- Site URL en Redirect URLs ingesteld
- Edge Function `ics` gepubliceerd, Verify JWT uit
- Repository-variabele `VITE_SUPABASE_URL` = `https://bsjtcuyoksxtanewoxfl.supabase.co`
- Toegangslijst (`20261221010000_allowlist.sql`) uitgevoerd en **Confirm email** uitgezet (geen mails bij aanmelden)

Nog te doen (zelf, omdat het sleutels zijn):
1. **Publishable key** kopiëren: Supabase → Project Settings → API Keys → *Publishable key* (`sb_publishable_…`).
   Zet hem op GitHub: repo → Settings → Secrets and variables → Actions → **Variables** → New variable
   `VITE_SUPABASE_ANON_KEY`. Daarna: Actions → *Deploy naar GitHub Pages* → **Run workflow**.
2. **Google-login** (optioneel, zie stap 2 hieronder).
3. Lokaal: `cp .env.example .env.local` en vul dezelfde URL + key in.

---

Hieronder het volledige stappenplan, voor als je het opnieuw moet doen.

## 1. Supabase-project

1. Ga naar https://supabase.com/dashboard → **New project**. Naam `commune-app`, regio **West EU (Frankfurt)** of **Amsterdam**, kies een databasewachtwoord.
2. **SQL Editor** → **New query** → plak de volledige inhoud van `supabase/migrations/20261221000000_init.sql` → **Run**. Doe daarna hetzelfde met `20261221010000_allowlist.sql`, `20261222000000_shopping_favorites.sql`, `20261222010000_residents_admin_only.sql` en `20261223000000_event_kind_meeting.sql`.
3. **Authentication → Sign In / Providers → Email**: zet **Confirm email** uit, zodat er bij aanmelden geen mail wordt gestuurd.
4. **Project Settings → API**: noteer de **Project URL** en de **anon public** key.

## 2. Inloggen instellen

**Authentication → URL Configuration**
- Site URL: `https://casperdijkvan-lgtm.github.io/commune-app/`
- Redirect URLs: voeg toe
  - `https://casperdijkvan-lgtm.github.io/commune-app/**`
  - `http://localhost:5173/**`

**E-mailtemplate (optioneel, vereist eigen SMTP)**: op het gratis plan kun je de mail niet aanpassen; de inloglink werkt alleen in dezelfde browser waarin je hem aanvroeg. Met eigen SMTP (Authentication → Emails → SMTP Settings) kun je de code in de mail zetten, zodat inloggen ook vanuit de app op je beginscherm werkt:

```html
<h2>Inloggen bij Commune</h2>
<p>Je code: <strong style="font-size:24px;letter-spacing:4px">{{ .Token }}</strong></p>
<p>Of klik: <a href="{{ .ConfirmationURL }}">inloggen</a></p>
```

**Google-login**
1. https://console.cloud.google.com → nieuw project → **APIs & Services → OAuth consent screen**: External, app-naam "Commune", je e-mail.
2. **Credentials → Create credentials → OAuth client ID** → Web application.
   - Authorized JavaScript origins: `https://casperdijkvan-lgtm.github.io`
   - Authorized redirect URI: `https://<jouw-project-ref>.supabase.co/auth/v1/callback`
3. Kopieer Client ID en Client secret naar Supabase → **Authentication → Sign In / Providers → Google** → aanzetten.

## 3. Agenda-functie (.ics)

Via het dashboard: **Edge Functions → Deploy a new function → Via Editor**, naam `ics`, plak de inhoud van `supabase/functions/ics/index.ts`, **Deploy**. Zet daarna bij de functie **Verify JWT** uit (de geheime token in de link is de beveiliging).

Of met de CLI:

```bash
npx supabase login
npx supabase functions deploy ics --no-verify-jwt --project-ref <jouw-project-ref> --use-api
```

## 4. GitHub & publicatie

```bash
cd ~/Development/commune-app
mkdir -p .github/workflows && mv setup/deploy.yml .github/workflows/deploy.yml && rmdir setup
git init -b main
git add .
git commit -m "Commune: eerste versie"
gh repo create casperdijkvan-lgtm/commune-app --public --source=. --push
```

Op GitHub in de repo:
1. **Settings → Pages → Source: GitHub Actions**.
2. **Settings → Secrets and variables → Actions → Variables**: voeg toe
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key
   (De anon key is bedoeld om publiek te zijn; de data is beveiligd met Row Level Security.)
3. **Actions → Deploy naar GitHub Pages → Run workflow** (of push iets).

De app staat dan op https://casperdijkvan-lgtm.github.io/commune-app/

## 5. Eerste gebruik

1. Open de app, kies **Account maken** met je e-mailadres en een wachtwoord, en maak het huishouden aan (Casper, Robin, Senne, Martijn en Julie staan al klaar). Alleen de allereerste gebruiker kan dit zonder op de lijst te staan.
2. Kies wie jij bent.
3. **Instellingen → Toegang**: voeg de e-mailadressen van je huisgenoten toe en koppel ze aan hun naam. Je krijgt per adres een tijdelijk wachtwoord om door te geven; zij wijzigen het bij **Instellingen → Wachtwoord**.
4. Op de iPhone: Safari → Deel → **Zet op beginscherm**.
5. **Instellingen → Agenda op iPhone** → *Abonneren in Agenda*.
