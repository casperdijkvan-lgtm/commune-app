// Agenda-abonnement (.ics) voor iOS/macOS Agenda, Google Calendar, enz.
// URL: https://<project>.supabase.co/functions/v1/ics?token=<geheime-token>
// Publiceren met "Verify JWT" UIT (de geheime token is de beveiliging).

import { createClient } from "jsr:@supabase/supabase-js@2";

type EventRow = {
  id: string;
  kind: "betty" | "logeren" | "vergadering" | "algemeen";
  title: string | null;
  all_day: boolean;
  start_date: string | null;
  end_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  person_id: string | null;
  guest_name: string | null;
  note: string | null;
  created_at: string;
};

const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// Regels langer dan 75 octets vouwen (RFC 5545)
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    const limit = out.length === 0 ? 75 : 74;
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = ch;
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.join("\r\n ");
}

const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateOnly = (d: string) => d.replace(/-/g, "");
function nextDay(d: string): string {
  const [y, m, day] = d.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + 1));
  return dt.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return new Response("Token ontbreekt", { status: 400 });

  // Service key: oude naam of het nieuwe sleutelsysteem
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceKey) {
    try {
      const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
      serviceKey = keys.default ?? Object.values(keys)[0] ?? "";
    } catch { /* leeg */ }
  }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, {
    auth: { persistSession: false },
  });

  const { data: tok } = await sb
    .from("calendar_tokens")
    .select("household_id, user_id")
    .eq("token", token)
    .maybeSingle();
  if (!tok) return new Response("Onbekende of ingetrokken link", { status: 404 });

  const { data: member } = await sb
    .from("members")
    .select("user_id")
    .eq("household_id", tok.household_id)
    .eq("user_id", tok.user_id)
    .maybeSingle();
  if (!member) return new Response("Geen toegang meer", { status: 404 });

  const [{ data: household }, { data: events }, { data: persons }] = await Promise.all([
    sb.from("households").select("name").eq("id", tok.household_id).single(),
    sb.from("events").select("*").eq("household_id", tok.household_id),
    sb.from("persons").select("id, name").eq("household_id", tok.household_id),
  ]);

  const names = new Map<string, string>((persons ?? []).map((p: { id: string; name: string }) => [p.id, p.name]));
  const calName = household?.name ?? "Huis";
  const stamp = utc(new Date().toISOString());

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//commune-app//NL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(calName)}`,
    "X-WR-TIMEZONE:Europe/Amsterdam",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];

  for (const e of (events ?? []) as EventRow[]) {
    const who = e.person_id ? names.get(e.person_id) : undefined;
    let summary: string;
    if (e.kind === "betty") summary = `🚗 Betty${who ? ` – ${who}` : ""}`;
    else if (e.kind === "logeren") summary = `🛏️ ${e.guest_name ?? "Logé"} logeert${who ? ` (bij ${who})` : ""}`;
    else summary = e.title ?? "Afspraak";

    lines.push("BEGIN:VEVENT", `UID:${e.id}@commune-app`, `DTSTAMP:${stamp}`);
    if (e.all_day && e.start_date && e.end_date) {
      lines.push(`DTSTART;VALUE=DATE:${dateOnly(e.start_date)}`, `DTEND;VALUE=DATE:${dateOnly(nextDay(e.end_date))}`);
    } else if (e.starts_at && e.ends_at) {
      lines.push(`DTSTART:${utc(e.starts_at)}`, `DTEND:${utc(e.ends_at)}`);
    } else {
      lines.pop(); lines.pop(); lines.pop();
      continue;
    }
    lines.push(`SUMMARY:${esc(summary)}`);
    if (e.note) lines.push(`DESCRIPTION:${esc(e.note)}`);
    lines.push(`CATEGORIES:${e.kind === "betty" ? "Betty" : e.kind === "logeren" ? "Logeren" : e.kind === "vergadering" ? "Vergadering" : "Algemeen"}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="huis.ics"',
      "Cache-Control": "max-age=300",
    },
  });
});
