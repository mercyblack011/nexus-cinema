import { Terminal, X } from 'lucide-react';

interface DebugViewProps {
    isOpen: boolean;
    onClose: () => void;
    data: any;
}

export function DebugView({ isOpen, onClose, data }: DebugViewProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-deep/80 backdrop-blur-sm fade-in">
            <div className="bg-bg-charcoal border border-primary/30 rounded-xl w-full max-w-4xl max-h-[80vh] flex flex-col shadow-2xl shadow-primary/10 overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-bg-deep/50 bg-bg-card">
                    <div className="flex items-center gap-2 text-primary">
                        <Terminal size={20} />
                        <h2 className="font-bold tracking-wider">MCP SERVER DEBUG MODE</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-text-muted hover:text-text-main transition-colors select-none"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 overflow-auto flex-grow bg-[#050505]">
                    <pre className="text-sm font-mono text-primary/90 whitespace-pre-wrap">
                        {data ? JSON.stringify(data, null, 2) : "// No data received yet from MCP server..."}
                    </pre>
                </div>

                {/* Footer */}
                <div className="p-3 bg-bg-card border-t border-bg-deep/50 text-xs text-text-muted flex justify-between">
                    <span>Target: https://subdonain.nihap.io</span>
                    <span>Response Format: JSON</span>
                </div>
            </div>
        </div>
    );
}
