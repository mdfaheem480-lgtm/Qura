import React, { useState } from 'react';
import {
  Brackets,
  ChevronDown,
  ChevronUp,
  Download,
  EyeOff,
  GitBranch,
  Keyboard,
  Languages,
  Loader2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Sun,
  Tags,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CanvasPreferences, TarkeebCanvas } from '../types/tarkeeb';

interface WorkspaceToolbarProps {
  canvas: TarkeebCanvas;
  totalLinksCount: number;
  totalGroupsCount: number;
  canUndo: boolean;
  isDark: boolean;
  inspectorOpen: boolean;
  practiceMode: boolean;
  isJumping: boolean;
  onRenameCanvas: (title: string) => void;
  onUpdatePreferences: (patch: Partial<CanvasPreferences>) => void;
  onJumpToVerse: (verseQuery: string) => Promise<void>;
  onStepVerse: (direction: 'prev' | 'next') => void;
  onOpenAddVerse: () => void;
  onTogglePracticeMode: () => void;
  onOpenShortcuts: () => void;
  onUndo: () => void;
  onExportCanvas: () => void;
  onToggleTheme: () => void;
  onToggleInspector: () => void;
}

export function WorkspaceToolbar({
  canvas,
  totalLinksCount,
  totalGroupsCount,
  canUndo,
  isDark,
  inspectorOpen,
  practiceMode,
  isJumping,
  onRenameCanvas,
  onUpdatePreferences,
  onJumpToVerse,
  onStepVerse,
  onOpenAddVerse,
  onTogglePracticeMode,
  onOpenShortcuts,
  onUndo,
  onExportCanvas,
  onToggleTheme,
  onToggleInspector,
}: WorkspaceToolbarProps) {
  const [jumpValue, setJumpValue] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(canvas.title);

  const handleTitleCommit = () => {
    const cleaned = draftTitle.trim();
    if (cleaned && cleaned !== canvas.title) {
      onRenameCanvas(cleaned);
    } else {
      setDraftTitle(canvas.title);
    }
    setIsEditingTitle(false);
  };

  const handleJumpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = jumpValue.trim();
    if (!cleaned) return;
    await onJumpToVerse(cleaned);
    setJumpValue('');
  };

  const firstKey = canvas.verses[0]?.verseKey;
  const lastKey = canvas.verses[canvas.verses.length - 1]?.verseKey;
  const verseRangeLabel =
    firstKey && lastKey && firstKey !== lastKey ? `${firstKey}–${lastKey.split(':')[1] || lastKey}` : firstKey || '';
  const groupsVisible = canvas.preferences.showGroups ?? true;

  return (
    <div className="border-b border-[#dde4e8] bg-[#ffffff] dark:border-[#1f2c34] dark:bg-[#10181d]">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-1.5 sm:gap-3 px-2.5 py-1.5 sm:px-6 sm:py-2.5">
        {/* Left: Canvas Title & Quiet Metadata */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {isEditingTitle ? (
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={handleTitleCommit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTitleCommit();
                if (e.key === 'Escape') {
                  setDraftTitle(canvas.title);
                  setIsEditingTitle(false);
                }
              }}
              autoFocus
              aria-label="Canvas title"
              className="w-52 rounded-md border border-teal-500/60 bg-transparent px-2 py-1 text-sm font-semibold text-[#11191f] outline-none dark:text-[#eef3f6]"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTitle(canvas.title);
                setIsEditingTitle(true);
              }}
              title="Click to rename canvas"
              className="max-w-[140px] sm:max-w-[200px] truncate text-left text-xs sm:text-sm font-semibold text-[#11191f] transition-colors hover:text-[#0f766e] dark:text-[#eef3f6] dark:hover:text-[#2dd4bf] cursor-pointer"
            >
              {canvas.title}
            </button>
          )}

          <div className="hidden items-center gap-2 text-xs text-[#5b6e7c] dark:text-[#7f94a3] xl:flex">
            {canvas.surahNameArabic && (
              <>
                <span className="font-arabic-ui text-sm text-[#1e2d37] dark:text-[#c7d6e0]">
                  {canvas.surahNameArabic}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            {verseRangeLabel && <span className="font-mono-tabular">{verseRangeLabel}</span>}
          </div>
        </div>

        {/* Center: Quick Jump & Verse Stepper */}
        <div className="flex items-center gap-1 sm:gap-2">
          <div className="flex items-center rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] dark:border-[#23323b] dark:bg-[#0d1317]">
            <button
              type="button"
              onClick={() => onStepVerse('prev')}
              title="Jump to previous verse"
              aria-label="Jump to previous verse"
              className="p-1 sm:p-1.5 text-[#5b6e7c] transition-colors hover:text-[#11191f] dark:text-[#849aa8] dark:hover:text-[#eef3f6] cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={() => onStepVerse('next')}
              title="Jump to next verse"
              aria-label="Jump to next verse"
              className="border-l border-[#d6dfe4] p-1 sm:p-1.5 text-[#5b6e7c] transition-colors hover:text-[#11191f] dark:border-[#23323b] dark:text-[#849aa8] dark:hover:text-[#eef3f6] cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <form onSubmit={handleJumpSubmit} className="flex items-center">
            <input
              type="text"
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              placeholder="2:255"
              aria-label="Jump to or load verse key"
              className="font-mono-tabular w-20 rounded-l-lg border border-r-0 border-[#d6dfe4] bg-[#f6f8f9] px-2 py-1 text-[11px] sm:px-2.5 sm:py-1.5 sm:text-xs text-[#11191f] placeholder:text-[#7c8f9c] focus:border-teal-500 focus:outline-none dark:border-[#23323b] dark:bg-[#0d1317] dark:text-[#e6edf2] dark:placeholder:text-[#5d7280] sm:w-32"
            />
            <button
              type="submit"
              disabled={isJumping}
              className="inline-flex items-center justify-center rounded-r-lg border border-[#d6dfe4] bg-[#edf2f4] px-2 py-1 text-[11px] sm:px-2.5 sm:py-1.5 sm:text-xs font-medium text-[#1e2d37] transition-colors hover:bg-[#e1eaee] disabled:opacity-60 dark:border-[#23323b] dark:bg-[#17232a] dark:text-[#d8e3ea] dark:hover:bg-[#1e2d36] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isJumping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Go'}
            </button>
          </form>

          <button
            type="button"
            onClick={onOpenAddVerse}
            title="Append more verses to this canvas"
            className="inline-flex items-center gap-1 rounded-lg border border-[#d6dfe4] bg-transparent px-1.5 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[#3b4d59] transition-colors hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#a8bac6] dark:hover:bg-[#17232a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Add Verse</span>
          </button>
        </div>

        {/* Right: Practice Mode, Display Layers, Density & Utility Controls */}
        <div className="flex flex-wrap items-center gap-0.5 sm:gap-1.5">
          {/* Self-Test Practice Mode Toggle */}
          <button
            type="button"
            onClick={onTogglePracticeMode}
            title="Hide saved POS tags & arrows to self-test from memory"
            className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-1.5 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              practiceMode
                ? 'border-amber-600/55 bg-amber-500/15 text-amber-800 dark:border-amber-400/55 dark:text-amber-300'
                : 'border-[#d6dfe4] text-[#4a5e6b] hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#96aab7] dark:hover:bg-[#17232a]'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{practiceMode ? 'Exit' : 'Quiz'}<span className="hidden sm:inline">{practiceMode ? ' Quiz' : ' Mode'}</span></span>
          </button>

          {/* Card Width / Density Selector */}
          <div
            role="group"
            aria-label="Card size"
            className="flex items-center rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] p-0.5 dark:border-[#23323b] dark:bg-[#0d1317]"
          >
            {([
              { col: 4 as const, label: 'S', title: 'Compact cards (fit more words)' },
              { col: 3 as const, label: 'M', title: 'Standard comfortable cards' },
              { col: 2 as const, label: 'L', title: 'Wide spacious cards' },
            ]).map(({ col, label, title }) => (
              <button
                key={col}
                type="button"
                onClick={() => onUpdatePreferences({ columns: col })}
                title={title}
                className={`rounded-md px-1.5 py-0.5 sm:px-2 sm:py-1 text-[10.5px] sm:text-xs font-medium transition-colors cursor-pointer ${
                  canvas.preferences.columns === col
                    ? 'bg-[#ffffff] text-[#11191f] shadow-xs dark:bg-[#1d2b33] dark:text-[#eef3f6]'
                    : 'text-[#627583] hover:text-[#11191f] dark:text-[#788e9c] dark:hover:text-[#d8e3ea]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Canvas Zoom Out / Fit / Zoom In Cluster */}
          <div
            role="group"
            aria-label="Canvas zoom"
            className="flex items-center rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] p-0.5 dark:border-[#23323b] dark:bg-[#0d1317]"
          >
            <button
              type="button"
              onClick={() => {
                const cur = canvas.preferences.fitMode ? 0.75 : (canvas.preferences.zoom ?? 1);
                const step = cur <= 0.35 ? 0.05 : cur <= 0.65 ? 0.1 : 0.15;
                const next = Math.max(0.1, Number((cur - step).toFixed(2)));
                onUpdatePreferences({ fitMode: false, zoom: next });
              }}
              disabled={!canvas.preferences.fitMode && (canvas.preferences.zoom ?? 1) <= 0.101}
              title="Zoom out to see the whole verse"
              aria-label="Zoom out canvas"
              className="rounded-md p-1 text-[#5b6e7c] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] disabled:opacity-35 dark:text-[#849aa8] dark:hover:bg-[#1d2b33] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (canvas.preferences.fitMode) {
                  onUpdatePreferences({ fitMode: false, zoom: 1 });
                } else {
                  onUpdatePreferences({ fitMode: true });
                }
              }}
              title={
                canvas.preferences.fitMode
                  ? 'Currently fitted to screen — click to reset to 100%'
                  : 'Click to fit the entire verse on screen'
              }
              aria-label={canvas.preferences.fitMode ? 'Reset canvas zoom to 100%' : 'Fit entire verse on screen'}
              className={`font-mono-tabular rounded-md px-1.5 py-0.5 sm:px-2 sm:py-1 text-[10.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                canvas.preferences.fitMode
                  ? 'bg-teal-500/15 text-[#0f766e] dark:bg-teal-400/15 dark:text-[#2dd4bf]'
                  : 'text-[#2c3f4c] hover:bg-[#edf2f4] dark:text-[#c7d6df] dark:hover:bg-[#1d2b33]'
              }`}
            >
              {canvas.preferences.fitMode ? 'Fit' : `${Math.round((canvas.preferences.zoom ?? 1) * 100)}%`}
            </button>
            <button
              type="button"
              onClick={() => {
                const cur = canvas.preferences.fitMode ? 0.85 : (canvas.preferences.zoom ?? 1);
                const step = cur < 0.35 ? 0.05 : cur < 0.65 ? 0.1 : 0.15;
                const next = Math.min(1.5, Number((cur + step).toFixed(2)));
                onUpdatePreferences({ fitMode: false, zoom: next });
              }}
              disabled={!canvas.preferences.fitMode && (canvas.preferences.zoom ?? 1) >= 1.5}
              title="Zoom in for larger text"
              aria-label="Zoom in canvas"
              className="rounded-md p-1 text-[#5b6e7c] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] disabled:opacity-35 dark:text-[#849aa8] dark:hover:bg-[#1d2b33] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Toggle Nested Brackets */}
          <button
            type="button"
            onClick={() => onUpdatePreferences({ showGroups: !groupsVisible })}
            title="Toggle nested clause brackets"
            className={`inline-flex items-center gap-0.5 sm:gap-1 rounded-lg border px-1.5 py-1 sm:px-2 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              groupsVisible
                ? 'border-teal-600/40 bg-teal-500/10 text-[#0f766e] dark:border-teal-400/35 dark:bg-teal-400/12 dark:text-[#2dd4bf]'
                : 'border-[#d6dfe4] text-[#5b6e7c] hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#849aa8] dark:hover:bg-[#17232a]'
            }`}
          >
            <Brackets className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono-tabular">{totalGroupsCount}</span>
          </button>

          {/* Toggle Arrows */}
          <button
            type="button"
            onClick={() => onUpdatePreferences({ showArrows: !canvas.preferences.showArrows })}
            title="Toggle relationship arrows"
            className={`inline-flex items-center gap-0.5 sm:gap-1 rounded-lg border px-1.5 py-1 sm:px-2 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              canvas.preferences.showArrows
                ? 'border-teal-600/40 bg-teal-500/10 text-[#0f766e] dark:border-teal-400/35 dark:bg-teal-400/12 dark:text-[#2dd4bf]'
                : 'border-[#d6dfe4] text-[#5b6e7c] hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#849aa8] dark:hover:bg-[#17232a]'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono-tabular">{totalLinksCount}</span>
          </button>

          {/* Toggle Translations */}
          <button
            type="button"
            onClick={() => onUpdatePreferences({ showTranslations: !canvas.preferences.showTranslations })}
            title="Toggle all word translations"
            aria-label="Toggle all word translations"
            className={`inline-flex items-center rounded-lg border p-1 sm:p-1.5 text-xs font-medium transition-colors cursor-pointer ${
              canvas.preferences.showTranslations
                ? 'border-teal-600/40 bg-teal-500/10 text-[#0f766e] dark:border-teal-400/35 dark:bg-teal-400/12 dark:text-[#2dd4bf]'
                : 'border-[#d6dfe4] text-[#5b6e7c] hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#849aa8] dark:hover:bg-[#17232a]'
            }`}
          >
            <Languages className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Toggle Role Tags */}
          <button
            type="button"
            onClick={() => onUpdatePreferences({ showTags: !canvas.preferences.showTags })}
            title="Toggle grammatical analysis tags"
            aria-label="Toggle grammatical analysis tags"
            className={`inline-flex items-center rounded-lg border p-1 sm:p-1.5 text-xs font-medium transition-colors cursor-pointer ${
              canvas.preferences.showTags
                ? 'border-teal-600/40 bg-teal-500/10 text-[#0f766e] dark:border-teal-400/35 dark:bg-teal-400/12 dark:text-[#2dd4bf]'
                : 'border-[#d6dfe4] text-[#5b6e7c] hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#849aa8] dark:hover:bg-[#17232a]'
            }`}
          >
            <Tags className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span className="mx-0.5 hidden h-5 w-px bg-[#dde4e8] dark:bg-[#223039] sm:inline-block" aria-hidden="true" />

          {/* Keyboard Shortcuts */}
          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Keyboard speed tagging shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="hidden sm:inline-flex rounded-lg border border-transparent p-1.5 text-[#5b6e7c] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#17232a] dark:hover:text-[#eef3f6] cursor-pointer"
          >
            <Keyboard className="h-4 w-4" />
          </button>

          {/* Undo */}
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo last change (Ctrl+Z)"
            aria-label="Undo last change"
            className="rounded-lg border border-transparent p-1 sm:p-1.5 text-[#5b6e7c] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] disabled:opacity-35 dark:text-[#849aa8] dark:hover:bg-[#17232a] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          {/* Export JSON */}
          <button
            type="button"
            onClick={onExportCanvas}
            title="Export canvas as JSON backup"
            aria-label="Export canvas as JSON"
            className="hidden sm:inline-flex rounded-lg border border-transparent p-1.5 text-[#5b6e7c] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#17232a] dark:hover:text-[#eef3f6] cursor-pointer"
          >
            <Download className="h-4 w-4" />
          </button>

          {/* Theme Switch */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="rounded-lg border border-transparent p-1 sm:p-1.5 text-[#5b6e7c] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#17232a] dark:hover:text-[#eef3f6] cursor-pointer"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>

          {/* Inspector Toggle */}
          <button
            type="button"
            onClick={onToggleInspector}
            title={inspectorOpen ? 'Hide Inspector panel' : 'Show Inspector panel'}
            aria-label={inspectorOpen ? 'Hide Inspector panel' : 'Show Inspector panel'}
            className={`rounded-lg border p-1 sm:p-1.5 transition-colors cursor-pointer ${
              inspectorOpen
                ? 'border-teal-600/40 bg-teal-500/10 text-[#0f766e] dark:border-teal-400/35 dark:bg-teal-400/12 dark:text-[#2dd4bf]'
                : 'border-[#d6dfe4] text-[#5b6e7c] hover:bg-[#edf2f4] dark:border-[#23323b] dark:text-[#849aa8] dark:hover:bg-[#17232a]'
            }`}
          >
            {inspectorOpen ? <PanelRightClose className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <PanelRightOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
