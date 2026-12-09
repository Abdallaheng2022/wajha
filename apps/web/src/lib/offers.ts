import type { OfferInput, OfferState } from "../types/offer.ts";

// Pure offer rules shared by the dashboard form (live errors) and the API.

export const TITLE_MAX = 80;
export const DESC_MAX = 300;
export const MAX_DAYS = 92;

export function offerState(o: { starts_at: string; ends_at: string }, now = new Date()): OfferState {
  if (new Date(o.ends_at) <= now) return "ended";
  return new Date(o.starts_at) > now ? "scheduled" : "active";
}

/** `isNew`: a new offer must not already be over. Returns Arabic messages; empty = valid. */
export function validateOffer(o: OfferInput, { isNew, now = new Date() }: { isNew: boolean; now?: Date }): string[] {
  const errors: string[] = [];
  const title = o.title.trim();
  if (title.length < 3) errors.push("العنوان قصير جداً");
  if (title.length > TITLE_MAX) errors.push(`العنوان أطول من ${TITLE_MAX} حرفاً`);
  if ((o.description ?? "").length > DESC_MAX) errors.push(`الوصف أطول من ${DESC_MAX} حرف`);
  const s = Date.parse(o.starts_at), e = Date.parse(o.ends_at);
  if (Number.isNaN(s) || Number.isNaN(e)) return [...errors, "حدّد تاريخ البداية والنهاية"];
  if (e <= s) errors.push("النهاية يجب أن تكون بعد البداية");
  else if (e - s > MAX_DAYS * 86_400_000) errors.push(`مدة العرض أطول من ${MAX_DAYS} يوماً`);
  if (isNew && e <= now.getTime()) errors.push("تاريخ النهاية مضى");
  if (o.branch_ids && o.branch_ids.length === 0) errors.push("اختر فرعاً واحداً على الأقل أو «كل الفروع»");
  return errors;
}
