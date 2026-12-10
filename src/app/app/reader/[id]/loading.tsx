export default function ReaderLoading() {
  return (
    <div className="flex h-dvh flex-col bg-bg">
      <div className="flex h-14 items-center gap-3 border-b border-line bg-panel px-4">
        <div className="skeleton h-6 w-32 rounded-lg" />
        <div className="ml-auto flex gap-2">
          <div className="skeleton h-8 w-28 rounded-xl" />
          <div className="skeleton h-8 w-24 rounded-xl" />
        </div>
      </div>
      <div className="flex flex-1">
        <div className="hidden w-[268px] border-r border-line bg-panel p-3 xl:block">
          <div className="skeleton h-8 w-40 rounded-lg" />
          <div className="mt-3 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-16 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="flex-1 bg-bg2 p-8">
          <div className="mx-auto w-[min(640px,90%)] space-y-6">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="skeleton aspect-[1/1.414] w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="hidden w-[360px] border-l border-line bg-panel p-3 md:block">
          <div className="skeleton h-9 w-full rounded-xl" />
          <div className="mt-3 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-24 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
