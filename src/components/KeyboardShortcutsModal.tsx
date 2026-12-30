import { X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['←'], label: 'Next Arabic word (right-to-left reading flow)' },
  { keys: ['→'], label: 'Previous Arabic word' },
  { keys: ['1'], label: "Tag selected word as فعل (Fi'l · Verb)" },
  { keys: ['2'], label: 'Tag selected word as اسم (Ism · Noun)' },
  { keys: ['3'], label: 'Tag selected word as حرف (Harf · Particle)' },
  { keys: ['T'], label: 'Reveal or hide translation on selected word' },
  { keys: ['A'], label: 'Play or pause pronunciation audio for selected word' },
  { keys: ['L'], label: 'Start or finish a syntax arrow from selected word' },
  { keys: ['S'], label: 'Open Word Inspector & Morpheme Splitter' },
  { keys: ['Ctrl', 'Z'], label: 'Undo last canvas edit' },
  { keys: ['Esc'], label: 'Cancel linking, bracket selection, or close dialog' },
  { keys: ['?'], label: 'Open or close this keyboard shortcuts sheet' },
];

export function KeyboardShortcutsModal({ onClose }: KeyboardShortcutsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#cfd9df] bg-[#ffffff] p-5 shadow-2xl dark:border-[#24343e] dark:bg-[#11191f]"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="shortcuts-modal-title" className="text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
              Keyboard Speed Tagging
            </h2>
            <p className="mt-0.5 text-xs text-[#607482] dark:text-[#7e95a3]">
              Click any word card to focus it, then navigate and classify rapidly while watching lessons.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="rounded-lg p-1 text-[#607482] hover:bg-[#edf2f4] hover:text-[#11191f] dark:hover:bg-[#1b2830] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[#e7eef2] dark:divide-[#1d2a32]">
          {SHORTCUTS.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-2">
              <span className="text-xs text-[#2c3f4c] dark:text-[#c7d6e0]">{item.label}</span>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="font-mono-tabular rounded-md border border-[#cfd9df] bg-[#f4f7f9] px-2 py-0.5 text-[11px] font-semibold text-[#11191f] dark:border-[#2a3b45] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
