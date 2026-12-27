import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, PlayCircle, Video, Globe, Layers } from 'lucide-react';

interface SearchBarProps {
    value: string;
    site: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onSiteChange: (site: string) => void;
    onSearch: () => void;
    placeholder?: string;
}

const SITES = [
    { id: 'all', name: 'All Sites', icon: Layers, tag: 'Search everywhere' },
    { id: '1tamilmv', name: '1TamilMV', icon: PlayCircle, tag: 'Tamil & English' },
    { id: 'moviesda', name: 'Moviesda18', icon: Video, tag: 'Tamil only' },
    { id: 'isaidub', name: 'Isaidub', icon: Globe, tag: 'English Dubbed' },
];

export function SearchBar({ value, site, onChange, onSiteChange, onSearch, placeholder = "Search for movies or series..." }: SearchBarProps) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            onSearch();
        }
    };

    // Close on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const selectedSite = SITES.find(s => s.id === site) || SITES[0];

    return (
        <div className="relative w-full group">
            {/* Outer Glow Wrapper */}
            <div className="relative flex items-center bg-white/[0.01] backdrop-blur-xl border border-white/10 rounded-xl shadow-card transition-all duration-300 focus-within:border-accent/50 focus-within:shadow-accent-glow">

                {/* Search Icon */}
                <div className="pl-4 sm:pl-5 text-foreground-muted group-focus-within:text-accent transition-colors shrink-0">
                    <Search size={18} strokeWidth={2.5} />
                </div>

                {/* Main Input */}
                <input
                    type="text"
                    className="w-full bg-transparent text-foreground text-sm sm:text-base font-normal block pl-3 pr-1 sm:pr-2 py-4 outline-none placeholder:text-foreground-subtle min-w-0"
                    placeholder={placeholder}
                    value={value}
                    onChange={onChange}
                    onKeyDown={handleKeyDown}
                />

                <div className="shrink-0 h-6 w-px bg-white/10 mx-1 sm:mx-2"></div>

                {/* Custom Site Selector */}
                <div className="relative shrink-0 flex items-center" ref={dropdownRef}>
                    <button
                        onClick={() => setIsOpen(!isOpen)}
                        className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 h-12 text-foreground-muted hover:text-white transition-colors text-sm font-medium focus:outline-none border-l border-white/10"
                    >
                        <selectedSite.icon size={16} className="text-accent sm:text-foreground-muted" />
                        <span className="hidden sm:inline">{selectedSite.name}</span>
                        <ChevronDown size={12} className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {/* Linear-Style Dropdown Menu */}
                    {isOpen && (
                        <div className="absolute top-[calc(100%+8px)] right-0 w-56 p-1.5 
                                      bg-white/[0.01] backdrop-blur-xl 
                                      border border-white/[0.08] rounded-xl 
                                      shadow-[0_10px_40px_rgba(0,0,0,0.5),0_0_0_1px_rgba(255,255,255,0.06)]
                                      z-[100] animate-in max-h-[60vh] overflow-y-auto"
                        >
                            <div className="px-2 py-1.5 text-[10px] font-mono tracking-[0.2em] uppercase text-[#8A8F98]/50 mb-1">
                                Discovery Source
                            </div>

                            <div className="flex flex-col gap-0.5">
                                {SITES.map((s, i) => {
                                    const Icon = s.icon;
                                    const isSelected = s.id === site;
                                    return (
                                        <button
                                            key={s.id}
                                            onClick={() => {
                                                onSiteChange(s.id);
                                                setIsOpen(false);
                                            }}
                                            className="group flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 
                                                       hover:bg-white/[0.05] relative overflow-hidden text-left animate-item-in"
                                            style={{ animationDelay: `${i * 0.05}s` }}
                                        >
                                            {/* Selected Indicator Bar */}
                                            {isSelected && (
                                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 bg-[#5E6AD2] rounded-full" />
                                            )}

                                            <Icon className={`w-4 h-4 transition-colors ${isSelected ? 'text-accent' : 'text-[#8A8F98] group-hover:text-accent'}`} />
                                            <div className="flex flex-col">
                                                <span className={`text-sm font-medium transition-colors ${isSelected ? 'text-[#EDEDEF]' : 'text-[#8A8F98] group-hover:text-[#EDEDEF]'}`}>
                                                    {s.name}
                                                </span>
                                                <span className="text-[10px] text-[#8A8F98]/70 font-mono">
                                                    ({s.tag})
                                                </span>
                                            </div>

                                            {/* Subtle Glow Background on Hover */}
                                            <div className="absolute inset-0 bg-accent/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Etched Divider */}
                            <div className="my-1.5 linear-divider" />

                            <div className="px-3 py-1.5 text-[9px] font-mono text-[#8A8F98]/30 text-center uppercase tracking-widest">
                                Premium Discovery Engine
                            </div>
                        </div>
                    )}
                </div>

                {/* Primary Search Button */}
                <div className="p-1.5 sm:p-2 shrink-0">
                    <button
                        onClick={onSearch}
                        className="group relative overflow-hidden h-10 sm:h-auto px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-[10px] bg-[#5E6AD2] text-[#EDEDEF] text-sm font-medium flex items-center gap-2 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_4px_12px_rgba(94,106,210,0.3)] hover:bg-[#6872D9] hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_8px_20px_rgba(94,106,210,0.4)] active:scale-[0.98] focus:outline-none"
                    >
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-[shine_0.5s_ease-in-out]"></div>
                        <Search size={16} strokeWidth={2.5} />
                        <span className="relative z-10 hidden sm:inline">Search</span>
                    </button>
                </div>
            </div>

            {/* Sub-label for precision feeling */}
            <div className="mt-3 hidden sm:flex gap-4 text-[10px] font-mono tracking-widest text-foreground-subtle opacity-0 group-focus-within:opacity-100 transition-opacity translate-x-1">
                <span>SEARCH THE MOVIE NAME ON GOOGLE THEN COPY PASTE HERE</span>
            </div>
        </div>
    );
}
