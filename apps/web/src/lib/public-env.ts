// Client-safe environment. NEXT_PUBLIC_* must be referenced literally so Next.js inlines them.
export const publicEnv = {
  PMTILES_URL: process.env.NEXT_PUBLIC_PMTILES_URL || undefined,
} as const;
