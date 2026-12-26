export default function Loading() {
  return (
    <div
      className="mx-auto grid w-full max-w-6xl gap-4 p-6 animate-pulse"
      role="status"
      aria-busy="true"
      aria-label="Memuat Humanis Insight"
    >
      <div className="h-8 w-56 rounded-xl bg-slate-200" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-28 rounded-2xl bg-slate-200/80" />
        <div className="h-28 rounded-2xl bg-slate-200/80" />
        <div className="h-28 rounded-2xl bg-slate-200/80" />
      </div>
      <div className="h-64 rounded-2xl bg-slate-200/70" />
    </div>
  );
}
