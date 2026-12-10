const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const fmt = (d: Date) =>
  new Intl.DateTimeFormat("ar", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

/** Pure: the "your claim was approved" message. All user text is escaped in the HTML part. */
export function setupEmail(p: { name: string; brand: string; url: string; expires: Date }) {
  const subject = `تمت الموافقة على طلبك لإدارة «${p.brand}» على وِجهة`;
  const text = [
    `مرحباً ${p.name}،`,
    `وافقنا على طلبك لإدارة صفحة «${p.brand}» على وِجهة.`,
    `فعّل حسابك من هذا الرابط (يعمل مرة واحدة، حتى ${fmt(p.expires)}):`,
    p.url,
    "إن لم تطلب هذا فتجاهل الرسالة.",
  ].join("\n\n");
  const html = `<!doctype html><html lang="ar" dir="rtl"><body style="font-family:Tahoma,Arial,sans-serif;color:#1f2937;line-height:1.7">
<p>مرحباً ${esc(p.name)}،</p>
<p>وافقنا على طلبك لإدارة صفحة «${esc(p.brand)}» على وِجهة.</p>
<p><a href="${esc(p.url)}" style="display:inline-block;background:#0f4c5c;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none">فعّل حسابك</a></p>
<p style="font-size:13px;color:#6b7280">الرابط يعمل مرة واحدة، حتى ${esc(fmt(p.expires))}. إن لم تطلب هذا فتجاهل الرسالة.</p>
</body></html>`;
  return { subject, text, html };
}
