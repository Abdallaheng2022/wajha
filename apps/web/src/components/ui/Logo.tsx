export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`grid place-items-center rounded-xl bg-brand font-bold text-white shadow-sm ${small ? "size-8 text-base" : "size-10 text-xl"}`}>
        و
      </span>
      <span className="leading-tight">
        <span className={`block font-bold text-brand-900 ${small ? "text-base" : "text-lg"}`}>وِجهة</span>
        {!small && <span className="block text-xs text-gray-500">كل الفروع على خريطة واحدة</span>}
      </span>
    </span>
  );
}
