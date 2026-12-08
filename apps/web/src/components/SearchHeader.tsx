type Props = {
  q: string;
  onQChange: (q: string) => void;
  onSubmit: () => void;
  hasLocation: boolean;
  onLocate: () => void;
  openNow: boolean;
  onOpenNowChange: (v: boolean) => void;
};

export function SearchHeader(p: Props) {
  return (
    <header className="bg-brand px-4 pb-4 pt-3 text-white">
      <h1 className="mb-3 text-xl font-bold">وِجهة <span className="text-sm font-normal opacity-70">· Wajha</span></h1>
      <form role="search" onSubmit={(e) => { e.preventDefault(); p.onSubmit(); }} className="flex gap-2">
        <input
          value={p.q} onChange={(e) => p.onQChange(e.target.value)} autoFocus
          aria-label="ابحث عن علامة أو صنف" placeholder="شاورما، كنافة، صيدلية، eczane…"
          className="min-w-0 flex-1 rounded-lg px-3 py-2 text-gray-900 outline-none focus:ring-2 focus:ring-accent"
        />
        <button className="rounded-lg bg-accent px-4 font-medium">بحث</button>
      </form>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <button type="button" onClick={p.onLocate} aria-pressed={p.hasLocation}
          className="rounded-full border border-white/40 px-3 py-1 hover:bg-white/10">
          {p.hasLocation ? "📍 موقعك مفعّل" : "📍 استخدم موقعي"}
        </button>
        <label className="flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={p.openNow} onChange={(e) => p.onOpenNowChange(e.target.checked)} />
          مفتوح الآن فقط
        </label>
      </div>
    </header>
  );
}
