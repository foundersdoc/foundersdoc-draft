/**
 * 0464 (security project: alerts): a daily check that posts to the team's private Slack channel only when
 * something needs a look, and a short weekly summary on Mondays. Pure, so it can be tested; the cron
 * (/api/security/daily) reads the snapshot from the database (SQL security_alerts) and posts the lines.
 * Lines name Founders Doc administrators only: never clients, emails, links, codes or IP addresses.
 */

export interface Snapshot {
  admins: Array<{ id: string; name: string; two_step: boolean }>;
  new_users_24h: number;
  factor_changes_24h: Array<{ name: string; status: string }>;
  code_locked_24h: number;
}

export interface State {
  admin_ids: string[];
}

/** more new accounts than this in a day is unusual for us (possible bot sign-ups) */
export const SIGNUP_SPIKE = 40;

export function securityLines(snap: Snapshot, before: State | null, monday: boolean): string[] {
  const out: string[] = [];
  if (before) {
    const added = snap.admins.filter((a) => !before.admin_ids.includes(a.id));
    for (const a of added) out.push(`:rotating_light: New Founders Doc administrator: *${a.name || "Unnamed account"}*. If this was not expected, remove the admin role in Supabase now and tell Rachel.`);
    const removed = before.admin_ids.filter((id) => !snap.admins.some((a) => a.id === id)).length;
    if (removed) out.push(`:information_source: ${removed} administrator${removed === 1 ? " was" : "s were"} removed in the last day.`);
  }
  for (const f of snap.factor_changes_24h) out.push(`:closed_lock_with_key: Two-step verification ${f.status === "verified" ? "turned on" : "changed"} for *${f.name || "an account"}*. If this was not them, reset it and tell Rachel.`);
  if (snap.code_locked_24h > 0) out.push(`:warning: FD Sign: ${snap.code_locked_24h} signing link${snap.code_locked_24h === 1 ? " was" : "s were"} locked after 5 wrong codes in the last day. Check the request activity before sending a new link.`);
  if (snap.new_users_24h > SIGNUP_SPIKE) out.push(`:warning: ${snap.new_users_24h} new accounts in the last day (usually far fewer). Possible bot sign-ups: check the newest accounts.`);
  if (monday) {
    const off = snap.admins.filter((a) => !a.two_step).map((a) => a.name || "Unnamed account");
    out.push(
      `:shield: Weekly security check: ${snap.admins.length} administrator${snap.admins.length === 1 ? "" : "s"}, ${snap.admins.length - off.length} with two-step verification on.` +
        (off.length ? ` Still to turn on (at /account/2fa): ${off.join(", ")}.` : " All administrators are protected.") +
        (out.length ? "" : " No alerts this week."),
    );
  }
  return out;
}

/** Monday in Singapore */
export const isMondaySgt = (now: number) => new Date(now + 8 * 3_600_000).getUTCDay() === 1;
