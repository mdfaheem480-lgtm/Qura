import { Plus } from 'lucide-react';
import { AppView } from '../types/tarkeeb';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNewCanvas: () => void;
}

export function TopBar({ activeView, onNavigate, onOpenNewCanvas }: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'workspace', label: 'Workspace' },
    { id: 'canvases', label: 'Canvases' },
    { id: 'guide', label: 'Grammar Guide' },
  ];

  return (
    <header className="sticky top-0 z-30 h-12 sm:h-14 border-b border-[#dde4e8] bg-[#f6f8f9]/95 backdrop-blur-sm dark:border-[#1f2c34] dark:bg-[#0d1317]/95">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="text-sm font-bold tracking-tight text-[#11191f] transition-opacity hover:opacity-80 sm:text-base dark:text-[#eef3f6] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="sm:hidden">Tarkeeb</span>
          <span className="hidden sm:inline">Tarkeeb Canvas</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Primary" className="flex items-center gap-3 sm:gap-6">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            const mobileLabel = item.id === 'guide' ? 'Guide' : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 text-xs font-medium transition-colors sm:text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                    : 'text-[#526572] hover:text-[#11191f] dark:text-[#8ea1ae] dark:hover:text-[#e6edf2]'
                }`}
              >
                <span className="sm:hidden">{mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 -bottom-[13px] left-0 h-[2px] bg-[#0f766e] sm:-bottom-[17px] dark:bg-[#2dd4bf]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenNewCanvas}
            aria-label="New Canvas"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0f766e] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0d655e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs dark:bg-[#14b8a6] dark:text-[#081214] dark:hover:bg-[#2dd4bf] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">New Canvas</span>
          </button>
        </div>
      </div>
    </header>
  );
}
