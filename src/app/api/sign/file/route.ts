import { NextRequest, NextResponse, after } from "next/server";
import { signStore } from "@/lib/sign/store";
import { hashToken, signedPdf, tokenCanSee } from "@/lib/sign/service";
import { downloadStep } from "@/lib/sign/slack";
import { adminEmail } from "@/lib/sign/http";
import { signAccount } from "@/lib/sign/account";
import type { SignStore } from "@/lib/sign/store";
import { stampId } from "@/lib/sign/stamp";
import { docOnly as onlyDoc, fileNameOf } from "@/lib/sign/filename";

/**
 * GET /api/sign/file?e=<envelope id>&t=<token>[&signed=1][&doc=1][&download=1][&raw=1]
 * doc=1: the signed document on its own, no audit trail page: for the on-screen preview only. 0467 (Rachel, 30 Dec:
 * "Cert should always be attached to the signed document like Dropbox Sign"): a signed copy that is downloaded always
 * carries the FD Sign certificate (audit trail) at the back, whatever is asked for.
 * The original PDF, or the signed one (signatures stamped on their lines + audit
 * trail). Allowed for a signer on that envelope (by their link) or an admin.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const store = signStore();
  if (store === "no-secret-key") return NextResponse.json({ error: "Not available." }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const envelopeId = q.get("e") ?? "";
  const token = q.get("t") ?? "";
  /* a signer (their link), a Founders Doc admin, or the account that sent it (FD Sign for everyone, SQL 119) */
  const owner = token ? false : await isOwner(store, envelopeId);
  const allowed = token ? await tokenCanSee(store, token, envelopeId) : owner || Boolean(await adminEmail());
  if (!allowed) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const env = await store.envelope(envelopeId);
  if (!env) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const wantSigned = q.get("signed") === "1";
  const docOnly = onlyDoc({ signed: wantSigned, doc: q.get("doc") === "1", download: q.get("download") === "1" });
  let bytes = wantSigned ? await signedPdf(store, envelopeId, { audit: !docOnly, origin: req.nextUrl.origin }) : await store.original(envelopeId);
  if (!bytes) return NextResponse.json({ error: "Not found." }, { status: 404 });
  /* 0316: the document ID on every page of what people read and download (the signed copy has it already).
     raw=1: the sender's own setup screen re-reads the untouched original to edit or copy a request. */
  const raw = q.get("raw") === "1" && !token;
  if (!wantSigned && !raw && !env.esop_holder_id) bytes = await stampId(bytes, env.id);
  /* 0233: a download (not a preview) tells #fdai-signing who took a copy; after the answer, so it never slows the file */
  if (q.get("download") === "1" && (token || owner)) {
    after(async () => {
      let by: Parameters<typeof downloadStep>[2] = { kind: "sender" };
      if (token) {
        const mine = (await store.signersByToken(hashToken(token)).catch(() => [])).find((m) => m.envelope_id === envelopeId);
        by = mine ? { kind: "signer", position: mine.position } : { kind: "copy" };
      }
      await downloadStep(store, envelopeId, by, wantSigned).catch(() => undefined);
    });
  }
  /* 0467 (Rachel: "do not change the file name… file names are impt"): the file keeps the exact name it was uploaded
     with, signed or not. Only characters a download header cannot carry are replaced in the plain name; the exact
     name (any language) goes in filename*. */
  const exact = fileNameOf(env.file_name, env.title);
  const plain = exact.replace(/["\\\r\n]/g, "_").replace(/[^\x20-\x7e]/g, "_");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${q.get("download") === "1" ? "attachment" : "inline"}; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(exact)}`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function isOwner(store: SignStore, envelopeId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(envelopeId)) return false;
  const [me, o] = await Promise.all([signAccount().catch(() => null), store.ownerOf(envelopeId).catch(() => null)]);
  return Boolean(me && o && o.owner_id === me.id);
}
