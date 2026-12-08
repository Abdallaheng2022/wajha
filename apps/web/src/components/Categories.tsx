export const CATEGORIES = [
  { q: "شاورما", label: "شاورما", emoji: "🥙" },
  { q: "فلافل", label: "فلافل", emoji: "🧆" },
  { q: "كنافة", label: "كنافة وحلويات", emoji: "🍮" },
  { q: "صيدلية", label: "صيدلية", emoji: "💊" },
] as const;

/** Start screen: quick category shortcuts instead of an empty panel. */
export function Categories({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="p-4">
      <h2 className="text-base font-semibold text-gray-900">ماذا تبحث اليوم؟</h2>
      <p className="mt-1 text-sm text-gray-500">اكتب اسم مطعم أو صنف، بالعربية أو التركية، وسنريك كل الفروع القريبة والمفتوحة الآن.</p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {CATEGORIES.map((c) => (
          <button key={c.q} type="button" onClick={() => onPick(c.q)}
            className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-3 text-start transition hover:border-brand-100 hover:bg-brand-50">
            <span className="grid size-10 place-items-center rounded-xl bg-gray-50 text-xl" aria-hidden="true">{c.emoji}</span>
            <span className="text-sm font-medium text-gray-800">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
