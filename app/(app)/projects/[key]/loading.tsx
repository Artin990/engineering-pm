export default function ProjectTabLoading() {
  return (
    <div className="w-full space-y-4 fd-page-in">
      <div className="fd-card p-5 flex items-center justify-between gap-4">
        <div className="space-y-2.5 flex-1">
          <div className="fd-skeleton h-6 w-48" />
          <div className="fd-skeleton h-4 w-72 max-w-full" />
        </div>
        <div className="fd-skeleton size-16 rounded-full shrink-0" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="fd-skeleton h-[220px] w-full rounded-2xl" />
        <div className="fd-skeleton h-[220px] w-full rounded-2xl" />
        <div className="fd-skeleton h-[220px] w-full rounded-2xl" />
        <div className="fd-skeleton h-[220px] w-full rounded-2xl" />
      </div>
    </div>
  );
}
