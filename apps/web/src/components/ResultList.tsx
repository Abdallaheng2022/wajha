import { BranchCard } from "@/components/BranchCard";
import { CATEGORIES, Categories } from "@/components/Categories";
import type { BranchHit } from "@/types/branch";

type Props = {
  query: string;
  results: BranchHit[] | null;
  total: number;
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onPick: (q: string) => void;
  onRetry: () => void;
};

function Skeleton() {
  return (
    <ul className="space-y-2.5 p-4" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex gap-3 rounded-2xl border border-gray-100 bg-white p-3.5">
          <div className="skeleton size-11 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-3 w-3/4" />
            <div className="skeleton h-4 w-20 rounded-full" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ResultList(p: Props) {
  if (p.loading && !p.results) return <><p role="status" className="sr-only">جارٍ البحث…</p><Skeleton /></>;
  if (p.error)
    return (
      <div role="alert" className="m-4 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
        {p.error}
        <button type="button" onClick={p.onRetry} className="ms-2 font-semibold underline">إعادة المحاولة</button>
      </div>
    );
  if (!p.results) return <Categories onPick={p.onPick} />;
  if (!p.results.length)
    return (
      <div className="p-6 text-center">
        <div className="text-4xl" aria-hidden="true">🔍</div>
        <p className="mt-2 font-semibold text-gray-900">لا نتائج لـ «{p.query}»</p>
        <p className="mt-1 text-sm text-gray-500">جرّب كلمة أخرى، أو اكتبها بالتركية، أو ألغِ فلتر «مفتوح الآن».</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <button key={c.q} type="button" onClick={() => p.onPick(c.q)}
              className="rounded-full bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-brand-50">
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>
    );

  const open = p.results.filter((r) => r.open_now).length;
  return (
    <div className={p.loading ? "opacity-60 transition" : "transition"}>
      <p className="px-4 pt-3 text-sm text-gray-500">
        <span className="font-semibold text-gray-900">{p.total}</span> فرعاً
        {" · "}<span className="text-green-700">{open} مفتوح الآن</span>
        {p.total > p.results.length && ` · يُعرض أول ${p.results.length}`}
      </p>
      <ul className="space-y-2.5 p-4 pt-3">
        {p.results.map((b) => (
          <BranchCard key={b.id} branch={b} selected={p.selectedId === b.id} onSelect={p.onSelect} />
        ))}
      </ul>
    </div>
  );
}
