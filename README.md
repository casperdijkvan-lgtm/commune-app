# Commune

Webapp voor ons huis: weekagenda met een foto van het fysieke planbord, mee-eten, boodschappen, klusjes en een gedeelde agenda (Betty de deelauto, logés, algemene afspraken) die je ook in iOS/macOS Agenda kunt zien.

**Live:** https://casperdijkvan-lgtm.github.io/commune-app/

## Wat zit erin

- **Eten**: per dag wie er mee-eet (ja / nee / misschien / later), het aantal eters, gasten (namen worden onthouden), logé-voorstellen en het vaste weekpatroon.
- **Bord**: foto's van het fysieke planbord onder elkaar, één per week met de nieuwste bovenaan; tik om te openen en in te zoomen. Bijsnijden kan bij het uploaden en achteraf. Op zondag een herinnering om de foto voor volgende week te uploaden.
- **Boodschappen**: simpele gedeelde lijst; afvinken zakt naar beneden, "Wis afgevinkt" ruimt op.
- **Klusjes**: lijst die je met ⠿ in volgorde sleept. Tik op de tekst om die aan te passen; daar zie je ook wie het klusje toevoegde en wanneer.
- **Agenda**: Betty-reserveringen (met waarschuwing bij dubbele boeking), logeren, commune-vergaderingen, algemene afspraken.
- **Instellingen**: toegang (lijst met e-mailadressen, gekoppeld aan bewoners), bewoners en kleuren, persoonlijke agendalink (.ics) voor iPhone/Mac, wachtwoord wijzigen.
- **Inloggen**: e-mail + wachtwoord. De beheerder voegt een adres toe en geeft een tijdelijk wachtwoord door; geen inloglinks per mail.
- Live bijgewerkt (Supabase Realtime), Nederlands, licht/donker volgens je telefoon, te installeren op het beginscherm.

## Techniek

Vite + React + TypeScript + Tailwind 4 · Supabase (Auth, Postgres met Row Level Security, Storage, Realtime, Edge Function) · GitHub Pages via GitHub Actions.

```
src/
  lib/          supabase-client, datums, store (data + live-updates), agenda-hulpfuncties
  components/   iconen, sheet/knoppen, sleepbare lijst, checklist
  screens/      Eten, Bord, Boodschappen, Klusjes, Agenda, Afspraak, Instellingen, Inloggen, Welkom
supabase/
  migrations/   databasestructuur + beveiliging
  functions/ics agenda-abonnement
```

## Lokaal draaien

```bash
npm install
cp .env.example .env.local   # vul URL en anon key in
npm run dev
```

Installatie van Supabase, Google-login en publicatie: zie **[SETUP.md](SETUP.md)**.

## Later

- Foto van het planbord automatisch uitlezen met AI (voorstel voor de mee-eetlijst, met bevestigen).
