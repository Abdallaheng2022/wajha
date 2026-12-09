export function formatDistance(m: number | null) {
  if (m == null) return null;
  return m < 1000 ? `${Math.round(m / 10) * 10} م` : `${(m / 1000).toFixed(1)} كم`;
}

export const telHref = (phone: string) => `tel:${phone.replace(/\s/g, "")}`;
export const whatsappHref = (n: string) => `https://wa.me/${n.replace(/\D/g, "")}`;

/** Phones open the native maps app via geo:, desktops get OpenStreetMap directions (no Google). */
export function directionsHref(lat: number, lng: number) {
  const mobile = typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent);
  return mobile
    ? `geo:${lat},${lng}?q=${lat},${lng}`
    : `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lng}`;
}

// Offers are entered in Istanbul time (UTC+3 all year since 2016), whatever the browser's zone.
const IST = "Europe/Istanbul";

/** ISO → value for <input type="datetime-local"> in Istanbul time ("YYYY-MM-DDTHH:MM"). */
export function toIstanbulInput(iso: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export const fromIstanbulInput = (v: string) => (v ? new Date(`${v}:00+03:00`).toISOString() : "");

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("ar", { timeZone: IST, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(iso));
