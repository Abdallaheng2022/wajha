import type { Locality } from "@/types/locality";

type Props = { items: Locality[]; onPick: (l: Locality) => void };

/** Neighbourhoods matching the query: picking one makes it the user's location (browser guesses are often off). */
export function LocalityChips({ items, onPick }: Props) {
  if (!items.length) return null;
  return (
    <div className="border-b border-gray-100 bg-white px-4 py-3">
      <p className="mb-2 text-xs font-medium text-gray-500">أحياء ومناطق — اختر حيّك ليصبح موقعك:</p>
      <div className="flex flex-wrap gap-2">
        {items.map((l) => (
          <button key={l.id} type="button" onClick={() => onPick(l)}
            className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-sm text-brand ring-1 ring-brand/15 hover:bg-brand hover:text-white">
            <span aria-hidden>📍</span>
            <span>{l.name_ar ?? l.name}</span>
            {l.name_ar && <bdi dir="ltr" className="text-xs opacity-70">{l.name}</bdi>}
            {l.district && l.district !== l.name && <span className="text-xs opacity-70">· {l.district}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
