// Rough Turkish -> Arabic-script transliteration, only to make place names findable when typed in
// Arabic ("يني بوسنا" -> Yenibosna). Not shown to users; search is fuzzy so it needn't be perfect.
const C: Record<string, string> = {
  b: "ب", c: "ج", ç: "تش", d: "د", f: "ف", g: "غ", h: "ه", j: "ج", k: "ك", l: "ل", m: "م",
  n: "ن", p: "ب", r: "ر", s: "س", ş: "ش", t: "ت", v: "ف", y: "ي", z: "ز", ğ: "",
};
const V: Record<string, string> = { a: "ا", â: "ا", e: "", ı: "ي", i: "ي", î: "ي", o: "و", ö: "و", u: "و", ü: "و", û: "و" };
const INITIAL: Record<string, string> = { a: "ا", â: "ا", e: "ا", ı: "ا", i: "اي", o: "او", ö: "او", u: "او", ü: "او" };

function word(w: string): string {
  let out = "";
  [...w].forEach((ch, i) => {
    let s = i === 0 && ch in INITIAL ? INITIAL[ch] : ch in C ? C[ch] : ch in V ? V[ch] : "";
    if (ch === "e" && i === w.length - 1) s = "ه"; // final e: "Beşiktaşe"-style endings read as ه
    if (s && out.endsWith(s)) s = ""; // doubled sounds ("Hürriyet": rr, iy) are written once
    out += s;
  });
  return out;
}

export function trToArabic(name: string): string {
  return name.toLocaleLowerCase("tr").split(/[^a-zçğıöşüâîû]+/).filter(Boolean).map(word).join(" ");
}

// Arabic spellings of Turkish names vary mostly in vowels and similar-sounding letters
// (حريات / حرييت / هوريت). The consonant skeleton ignores both: all three -> "هرت".
const SOUND: Record<string, string> = { ح: "ه", ة: "ه", ق: "ك", ط: "ت", ص: "س", ث: "س", ض: "ز", ظ: "ز", ذ: "ز", ء: "", ع: "" };
export function arabicSkeleton(s: string): string {
  return [...s.replace(/[^ء-ي]/g, "")]
    .map((ch) => SOUND[ch] ?? (/[اأإآوىيئؤ]/.test(ch) ? "" : ch))
    .join("")
    .replace(/(.)\1+/g, "$1");
}
