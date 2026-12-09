import { Icon, type IconName } from "@/components/ui/Icon";

type Props<K extends string> = { value: K; onChange: (k: K) => void; items: readonly (readonly [K, string, IconName])[] };

/** Segmented tab switcher. */
export function Tabs<K extends string>({ value, onChange, items }: Props<K>) {
  return (
    <div role="tablist" className="inline-flex rounded-2xl bg-white p-1 shadow-sm ring-1 ring-gray-200">
      {items.map(([k, label, icon]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${value === k ? "bg-brand text-white" : "text-gray-600 hover:bg-gray-50"}`}>
          <Icon name={icon} className="size-4" />{label}
        </button>
      ))}
    </div>
  );
}
