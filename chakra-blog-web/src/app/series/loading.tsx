export default function SeriesLoading() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
      <div className="mb-8 pb-4 border-b border-theme-border/80 space-y-2">
        <div className="h-8 w-24 bg-theme-surface-hover rounded-lg animate-pulse" />
        <div className="h-4 w-56 bg-theme-surface-hover rounded animate-pulse" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-theme-surface rounded-2xl border border-theme-border/80 overflow-hidden">
            <div className="h-44 bg-theme-surface-hover animate-pulse" />
            <div className="p-6 space-y-3">
              <div className="h-5 w-3/4 bg-theme-surface-hover rounded animate-pulse" />
              <div className="h-3 w-full bg-theme-surface-hover rounded animate-pulse" />
              <div className="h-3 w-2/3 bg-theme-surface-hover rounded animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
