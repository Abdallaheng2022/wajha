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
