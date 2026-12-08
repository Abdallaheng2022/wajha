// Text normalization for Arabic / Turkish / English search (plan §8.1).
// Same function must run at index time and at query time.

const AR_DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;

const AR_MAP: Record<string, string> = {
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا',
  'ة': 'ه',
  'ى': 'ي',
  'ؤ': 'و', 'ئ': 'ي',
  // Persian/Urdu lookalikes
  'ک': 'ك', 'ی': 'ي',
  // Arabic-Indic digits
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

const TR_MAP: Record<string, string> = {
  'ı': 'i', 'İ': 'i', 'ş': 's', 'Ş': 's', 'ç': 'c', 'Ç': 'c',
  'ğ': 'g', 'Ğ': 'g', 'ö': 'o', 'Ö': 'o', 'ü': 'u', 'Ü': 'u',
  'â': 'a', 'î': 'i', 'û': 'u',
};

export function normalize(input: string): string {
  let s = input.normalize('NFC').replace(AR_DIACRITICS, '').replace(TATWEEL, '');
  let out = '';
  for (const ch of s) out += AR_MAP[ch] ?? TR_MAP[ch] ?? ch;
  // toLowerCase after TR map so "I" -> "i" (not Turkish dotless) is consistent
  return out
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type Lang = 'ar' | 'tr' | 'en';

export function detectScript(s: string): Lang {
  if (/[؀-ۿ]/.test(s)) return 'ar';
  if (/[ıİşŞçÇğĞöÖüÜ]/.test(s)) return 'tr';
  return 'en';
}
