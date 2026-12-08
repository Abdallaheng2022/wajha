import { BranchCard } from "@/components/BranchCard";
import type { BranchHit } from "@/types/branch";

type Props = {
  results: BranchHit[] | null;
  total: number;
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function ResultList({ results, total, loading, error, selectedId, onSelect }: Props) {
  if (loading) return <p className="p-4 text-gray-500" role="status">جارٍ البحث…</p>;
  if (error) return <p className="p-4 text-red-700" role="alert">{error}</p>;
  if (!results) return null;
  if (!results.length) return <p className="p-4 text-gray-500">لا نتائج. جرّب كلمة أخرى أو اكتبها بالتركية.</p>;
  return (
    <>
      <p className="px-4 pt-3 text-sm text-gray-500">
        {total} فرعًا · {results.filter((r) => r.open_now).length} مفتوح الآن
        {total > results.length && ` · يُعرض أول ${results.length}`}
      </p>
      <ul>
        {results.map((b) => (
          <BranchCard key={b.id} branch={b} selected={selectedId === b.id} onSelect={onSelect} />
        ))}
      </ul>
    </>
  );
}
