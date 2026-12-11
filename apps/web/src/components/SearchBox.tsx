import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";

type Props = {
  q: string;
  onQChange: (q: string) => void;
  onSubmit: () => void;
  onFocus?: () => void;
  hasLocation: boolean;
  locating: boolean;
  onLocate: () => void;
  openNow: boolean;
  onOpenNowChange: (v: boolean) => void;
};

export function SearchBox(p: Props) {
  return (
    <div className="space-y-3">
      <form role="search" onSubmit={(e) => { e.preventDefault(); p.onSubmit(); }}
        className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-3 transition focus-within:border-brand focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/10">
        <Icon name="search" className="size-5 shrink-0 text-gray-400" />
        <input
          value={p.q} onChange={(e) => p.onQChange(e.target.value)} onFocus={p.onFocus} enterKeyHint="search"
          aria-label="ابحث عن علامة أو صنف أو حي" placeholder="شاورما، صيدلية، أو اسم حيّك…"
          className="min-w-0 flex-1 bg-transparent py-3 text-[15px] text-gray-900 outline-none placeholder:text-gray-400"
        />
        {p.q && (
          <button type="button" onClick={() => p.onQChange("")} aria-label="مسح البحث"
            className="grid size-7 place-items-center rounded-full text-gray-400 hover:bg-gray-200 hover:text-gray-600">
            <Icon name="x" className="size-4" />
          </button>
        )}
      </form>
      <div className="flex gap-2 overflow-x-auto">
        <Chip active={p.hasLocation} onClick={p.onLocate}>
          <Icon name="locate" className={`size-4 ${p.locating ? "animate-spin" : ""}`} />
          {p.hasLocation ? "بالقرب مني" : "استخدم موقعي"}
        </Chip>
        <Chip active={p.openNow} onClick={() => p.onOpenNowChange(!p.openNow)}>
          <Icon name="clock" className="size-4" />مفتوح الآن
        </Chip>
      </div>
    </div>
  );
}
