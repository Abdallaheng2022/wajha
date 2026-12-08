export function formatDistance(m: number | null) {
  if (m == null) return null;
  return m < 1000 ? `${Math.round(m)} م` : `${(m / 1000).toFixed(1)} كم`;
}

export const telHref = (phone: string) => `tel:${phone.replace(/\s/g, "")}`;
export const whatsappHref = (n: string) => `https://wa.me/${n.replace(/\D/g, "")}`;
export const geoHref = (lat: number, lng: number) => `geo:${lat},${lng}?q=${lat},${lng}`;
