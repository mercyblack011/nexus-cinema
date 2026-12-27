export function LoadingSkeleton() {
    return (
        <div className="bg-white/[0.01] rounded-[10px] p-0 overflow-hidden flex flex-col animate-pulse">
            {/* Image Skeleton */}
            <div className="w-full h-52 bg-white/[0.03] relative border-b border-white/[0.02]">
                <div className="absolute top-4 left-4 bg-white/[0.05] w-12 h-5 rounded font-mono"></div>
                <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-background-base/50 to-transparent"></div>
            </div>

            {/* Content Skeleton */}
            <div className="p-6 flex flex-col flex-grow">
                <div className="h-5 bg-white/10 rounded-md w-3/4 mb-3"></div>
                <div className="h-5 bg-white/10 rounded-md w-1/2 mb-6"></div>

                <div className="mt-auto pt-4 flex gap-2">
                    <div className="flex-1 h-10 bg-white/5 border border-white/5 rounded-lg"></div>
                    <div className="flex-1 h-10 bg-accent/10 rounded-lg"></div>
                </div>
            </div>
        </div>
    );
}

