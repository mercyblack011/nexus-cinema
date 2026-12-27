import { useState, useRef } from 'react';
import { Download, Link as LinkIcon } from 'lucide-react';

export interface Movie {
    id: string;
    title: string;
    url: string;
    imageUrl?: string;
    source: string;
}

interface MovieCardProps {
    movie: Movie;
}

export function MovieCard({ movie }: MovieCardProps) {
    const cardRef = useRef<HTMLDivElement>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [isHovered, setIsHovered] = useState(false);

    const [copied, setCopied] = useState(false);

    const handleCopy = async (e: React.MouseEvent) => {
        e.preventDefault();
        try {
            await navigator.clipboard.writeText(movie.url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy link:', err);
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        setMousePos({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        });
    };

    return (
        <div 
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="group relative glass-card premium-border p-0 flex flex-col hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1 shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_20px_rgba(0,0,0,0.4)]"
            style={{ borderRadius: '10px', overflow: 'hidden' }}
        >
            {/* Mouse-Tracking Spotlight */}
            <div 
                className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{
                    background: `radial-gradient(600px circle at ${mousePos.x}px ${mousePos.y}px, rgba(94, 106, 210, 0.1), transparent 40%)`,
                    borderRadius: '10px'
                }}
            />

            {/* Thumbnail Visual */}
            <div className="relative w-full h-48 bg-white/[0.01] flex items-center justify-center overflow-hidden">
                {movie.imageUrl ? (
                    <img 
                        src={movie.imageUrl} 
                        alt={movie.title} 
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                    />
                ) : (
                    <div className="text-6xl font-semibold bg-gradient-to-b from-white to-white/70 bg-clip-text text-transparent select-none tracking-tighter">
                        {movie.title.substring(0, 2).toUpperCase()}
                    </div>
                )}
                
                {/* Source Badge */}
                <div className="absolute top-4 left-4 font-mono text-[9px] tracking-[0.3em] px-2 py-1 rounded bg-background-base/80 backdrop-blur-md border border-white/10 text-foreground-muted uppercase z-20">
                    {movie.source}
                </div>
                
                {/* Visual Overlay for depth */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-60" />
            </div>

            {/* THE ETCHED LINE (Laser-cut transition) */}
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-white/[0.08] to-transparent shrink-0"></div>

            {/* Content Container */}
            <div className="p-6 flex flex-col flex-grow relative z-10 bg-transparent backdrop-blur-sm">
                <h3 className="text-base font-medium leading-tight mb-2 line-clamp-2 bg-gradient-to-b from-white to-white/70 bg-clip-text text-transparent" title={movie.title}>
                    {movie.title}
                </h3>
                
                <p className="text-[#8A8F98] text-xs font-medium mb-4">
                    INDEXED_SOURCE - [{movie.source.toUpperCase()}]
                </p>

                <div className="mt-auto pt-2 flex gap-3">
                    <button
                        onClick={handleCopy}
                        className="flex-1 h-9 bg-white/[0.03] hover:bg-white/[0.08] text-foreground text-xs font-medium rounded-[10px] flex items-center justify-center gap-2 border border-white/[0.06] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.3)] active:scale-[0.98]"
                    >
                        {copied ? (
                            <div className="flex items-center gap-2 text-green-400 animate-in fade-in zoom-in duration-200">
                                <LinkIcon size={12} />
                                <span>Copied!</span>
                            </div>
                        ) : (
                            <>
                                <LinkIcon size={12} className="opacity-60" />
                                <span>Copy</span>
                            </>
                        )}
                    </button>
                    <a
                        href={movie.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-9 bg-[#5E6AD2] hover:bg-[#6872D9] text-[#EDEDEF] text-xs font-semibold rounded-[10px] flex items-center justify-center gap-2 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_4px_12px_rgba(94,106,210,0.3)] hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_8px_20px_rgba(94,106,210,0.4)] active:scale-[0.98] relative overflow-hidden group/btn"
                    >
                        {/* Shine Effect */}
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:animate-[shine_0.5s_ease-in-out]"></div>
                        
                        <Download size={14} strokeWidth={2.5} />
                        <span>Download</span>
                    </a>
                </div>
            </div>

            {/* Hairline top light for elevated feel */}
            <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-opacity duration-500 ${isHovered ? 'opacity-100' : ''}`} style={{ borderRadius: '10px 10px 0 0' }} />
        </div>
    );
}
