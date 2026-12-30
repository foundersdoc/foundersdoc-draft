/**
 * 0467 (Rachel, 30 Dec 2026: "do not change the file name… file names are impt and we should not be tampering with the
 * file names"): a downloaded copy, signed or not, keeps the exact name the file was uploaded with. Pure.
 */
export function fileNameOf(fileName: string | null | undefined, title: string): string {
  const n = (fileName ?? "").trim() || `${title.trim() || "document"}.pdf`;
  return /\.pdf$/i.test(n) ? n : `${n}.pdf`;
}

/** 0467 ("Cert should always be attached to the signed document"): the signed document without its certificate only
 *  for the on-screen preview; anything downloaded carries the certificate. */
export function docOnly(q: { signed: boolean; doc: boolean; download: boolean }): boolean {
  return q.signed && q.doc && !q.download;
}
