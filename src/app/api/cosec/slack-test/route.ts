/**
 * /api/cosec/slack-test (0445): the team checks that Cosec notices (🔓 sign-in, 🎁 first visit, 👀 back, 💳 payment,
 * 📥 client request) reach Slack, by the same route they use. Founders Doc admins only. Opening it posts one test line
 * in COSEC_SLACK_CHANNEL and shows what happened. No client data is sent.
 */

import { getUser, isAdmin } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isSlackConfigured, teamNotice } from "@/lib/sign/slack";
import { cosecChannel } from "@/lib/cosec/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
  if (isSupabaseConfigured() && !(await getUser())) return json({ error: "Sign in with your Founders Doc account first." }, 401);
  if (isSupabaseConfigured() && !(await isAdmin())) return json({ error: "Founders Doc team only." }, 403);
  const channel = cosecChannel();
  if (!channel) return json({ ok: false, problem: "COSEC_SLACK_CHANNEL is not set in Vercel (or the site was not redeployed after adding it)." });
  const via = isSlackConfigured() ? "the Zap behind SIGN_SLACK_HOOK_URL" : "the FD Sign activity Zap";
  const sent = await teamNotice("🧪 Test: Cosec Slack notifications are working. Sent from the dashboard by the Founders Doc team; please ignore.", channel).catch(() => false);
  return json({
    ok: sent,
    channel,
    via,
    next: sent
      ? "Zapier accepted it. Check that the test line appears in the channel above within a minute."
      : "Zapier did not accept it: no hook is set up, or the Zap is off.",
  });
}
