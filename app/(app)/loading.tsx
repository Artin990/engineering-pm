export default function AppLoading() {
  return (
    <div className="grid h-full w-full grid-cols-1 gap-4 lg:grid-cols-12 fd-page-in">
      <div className="fd-panel lg:col-span-3 p-4 space-y-3">
        <div className="fd-skeleton h-6 w-28" />
        <div className="fd-skeleton h-9 w-full" />
        <div className="space-y-2 pt-2">
          <div className="fd-skeleton h-12 w-full" />
          <div className="fd-skeleton h-12 w-full" />
          <div className="fd-skeleton h-12 w-full" />
        </div>
      </div>
      <div className="lg:col-span-9 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="fd-skeleton h-7 w-44" />
          <div className="fd-skeleton h-9 w-32" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="fd-skeleton h-[164px] w-full rounded-2xl" />
          <div className="fd-skeleton h-[164px] w-full rounded-2xl" />
          <div className="fd-skeleton h-[164px] w-full rounded-2xl" />
        </div>
        <div className="fd-skeleton flex-1 min-h-[280px] w-full rounded-2xl" />
      </div>
    </div>
  );
}
