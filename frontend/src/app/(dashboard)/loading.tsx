export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse space-y-5" aria-busy="true" aria-label="Memuat halaman">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-line/70" />
        <div className="h-4 w-80 max-w-full rounded-md bg-line/50" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-24 rounded-2xl border border-line bg-surface p-4">
            <div className="h-3 w-20 rounded bg-line/70" />
            <div className="mt-3 h-6 w-24 rounded bg-line/60" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-line bg-surface p-5">
        <div className="h-4 w-44 rounded bg-line/70" />
        <div className="mt-4 space-y-3">
          <div className="h-10 rounded-xl bg-cream" />
          <div className="h-10 rounded-xl bg-cream" />
          <div className="h-10 rounded-xl bg-cream" />
        </div>
      </div>
    </div>
  );
}
