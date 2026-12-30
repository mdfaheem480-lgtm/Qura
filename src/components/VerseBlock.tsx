import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookCheck,
  BookOpen,
  Brackets,
  ChevronUp,
  GitBranch,
  ImageDown,
  Languages,
  Link2,
  RotateCcw,
  Trash2,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AnalysisTag,
  CanvasPreferences,
  PartOfSpeech,
  PhraseGroup,
  SyntaxLink,
  VerseBlockData,
  getWordPosList,
} from '../types/tarkeeb';
import { WordCard } from './WordCard';
import { VerseArrowsOverlay } from './VerseArrowsOverlay';
import { VerseGroupsBar } from './VerseGroupsBar';

interface VerseBlockProps {
  verse: VerseBlockData;
  preferences: CanvasPreferences;
  selectedWordId: string | null;
  linkingFrom: { verseId: string; wordId: string } | null;
  groupingDraft: { verseId: string; wordIds: string[] } | null;
  playingAudioId: string | null;
  spotlightLinkId: string | null;
  spotlightGroupId: string | null;
  practiceMode: boolean;
  revealedWordIds: Set<string>;
  practiceGuesses: Record<string, PartOfSpeech[]>;
  onSelectWord: (verseId: string, wordId: string) => void;
  onToggleWordPos: (verseId: string, wordId: string, pos: PartOfSpeech) => void;
  onPracticeGuessPos: (wordId: string, pos: PartOfSpeech) => void;
  onPracticeRevealWord: (wordId: string) => void;
  onAddWordTag: (verseId: string, wordId: string, tag: AnalysisTag) => void;
  onRemoveWordTag: (verseId: string, wordId: string, tagId: string) => void;
  onToggleWordTranslation: (verseId: string, wordId: string) => void;
  onUpdateWordCustomTranslation: (verseId: string, wordId: string, value: string) => void;
  onOpenWordSplitter: (verseId: string, wordId: string) => void;
  onPlayAudio: (id: string, url?: string) => void;
  onResetWord: (verseId: string, wordId: string) => void;
  onWordLinkClick: (verseId: string, wordId: string) => void;
  onToggleGroupingMode: (verseId: string) => void;
  onToggleGroupWord: (verseId: string, wordId: string) => void;
  onConfirmGroupSelection: () => void;
  onCancelGroupingMode: () => void;
  onEditGroup: (verseId: string, group: PhraseGroup) => void;
  onDeleteGroup: (verseId: string, groupId: string) => void;
  onHoverGroup: (groupId: string | null) => void;
  onExportVerseImage: (verse: VerseBlockData, format: 'png' | 'svg') => void;
  onToggleVerseFullText: (verseId: string) => void;
  onToggleVerseAllTranslations: (verseId: string) => void;
  onCollapseVerse: (verseId: string) => void;
  onResetVerse: (verseId: string) => void;
  onRemoveVerse: (verseId: string) => void;
  onEditLink: (verseId: string, link: SyntaxLink) => void;
  onFlipLink: (verseId: string, linkId: string) => void;
  onDeleteLink: (verseId: string, linkId: string) => void;
  onHoverLink: (linkId: string | null) => void;
  onOpenRealAnalysis: (verseId: string, initialTab?: 'reference' | 'tree' | 'compare') => void;
}

export function VerseBlock({
  verse,
  preferences,
  selectedWordId,
  linkingFrom,
  groupingDraft,
  playingAudioId,
  spotlightLinkId,
  spotlightGroupId,
  practiceMode,
  revealedWordIds,
  practiceGuesses,
  onSelectWord,
  onToggleWordPos,
  onPracticeGuessPos,
  onPracticeRevealWord,
  onAddWordTag,
  onRemoveWordTag,
  onToggleWordTranslation,
  onUpdateWordCustomTranslation,
  onOpenWordSplitter,
  onPlayAudio,
  onResetWord,
  onWordLinkClick,
  onToggleGroupingMode,
  onToggleGroupWord,
  onConfirmGroupSelection,
  onCancelGroupingMode,
  onEditGroup,
  onDeleteGroup,
  onHoverGroup,
  onExportVerseImage,
  onToggleVerseFullText,
  onToggleVerseAllTranslations,
  onCollapseVerse,
  onResetVerse,
  onRemoveVerse,
  onEditLink,
  onFlipLink,
  onDeleteLink,
  onHoverLink,
  onOpenRealAnalysis,
}: VerseBlockProps) {
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const [localHoveredLinkId, setLocalHoveredLinkId] = useState<string | null>(null);
  const [localHoveredGroupId, setLocalHoveredGroupId] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [arrowExtraBottom, setArrowExtraBottom] = useState(64);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [unscaledSize, setUnscaledSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [localZoomOverride, setLocalZoomOverride] = useState<{
    mode: 'fit' | 'manual';
    zoom: number;
  } | null>(null);

  const globalZoom = preferences.zoom ?? 1;
  const globalFitMode = Boolean(preferences.fitMode);

  // Sync back to global canvas zoom whenever the user adjusts the top toolbar zoom controls
  useEffect(() => {
    setLocalZoomOverride(null);
  }, [globalZoom, globalFitMode]);

  useEffect(() => {
    const vp = scrollViewportRef.current;
    const rib = ribbonRef.current;
    if (!vp || !rib) return;

    const measure = () => {
      const vpW = vp.clientWidth;
      const ribW = rib.offsetWidth;
      const ribH = rib.offsetHeight;
      setViewportWidth((prev) => (Math.abs(prev - vpW) > 1 ? vpW : prev));
      setUnscaledSize((prev) =>
        Math.abs(prev.w - ribW) > 1 || Math.abs(prev.h - ribH) > 1 ? { w: ribW, h: ribH } : prev
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    ro.observe(rib);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [verse.words.length, arrowExtraBottom, preferences.columns, preferences.showGroups, preferences.showArrows]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen]);

  const activeHoveredLinkId = localHoveredLinkId ?? spotlightLinkId;
  const activeHoveredGroupId = localHoveredGroupId ?? spotlightGroupId;

  const activeHoveredLink = useMemo(
    () => verse.links.find((l) => l.id === activeHoveredLinkId) ?? null,
    [verse.links, activeHoveredLinkId]
  );

  const groups = verse.groups || [];
  const activeHoveredGroup = useMemo(
    () => groups.find((g) => g.id === activeHoveredGroupId) ?? null,
    [groups, activeHoveredGroupId]
  );

  const linkCountByWord = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of verse.links) {
      map.set(l.fromWordId, (map.get(l.fromWordId) || 0) + 1);
      map.set(l.toWordId, (map.get(l.toWordId) || 0) + 1);
    }
    return map;
  }, [verse.links]);

  const isLinkingInThisVerse = linkingFrom?.verseId === verse.id;
  const isGroupingInThisVerse = groupingDraft?.verseId === verse.id;

  // One consistent horizontal RTL card geometry across all screens (aligned 1:1 with Nested Brackets above!)
  const cardWidthPx =
    preferences.columns === 2 ? 288 : preferences.columns === 4 ? 196 : 224;
  const cardGapPx = 12;

  const fitZoom =
    unscaledSize.w > 0 && viewportWidth > 0
      ? Math.max(0.1, Math.min(1, Number(((viewportWidth - 4) / unscaledSize.w).toFixed(3))))
      : 1;

  const activeZoomMode = localZoomOverride ? localZoomOverride.mode : globalFitMode ? 'fit' : 'manual';
  const rawEffectiveZoom =
    activeZoomMode === 'fit'
      ? fitZoom
      : localZoomOverride
        ? localZoomOverride.zoom
        : globalZoom;
  const effectiveZoom = Math.max(0.1, Math.min(1.5, rawEffectiveZoom));
  const isZoomedOutToFit = activeZoomMode === 'fit';
  const isOverflowing = unscaledSize.w > 0 && viewportWidth > 0 && unscaledSize.w * effectiveZoom > viewportWidth + 2;

  const handleZoomOut = () => {
    setLocalZoomOverride((cur) => {
      const base = cur ? cur.zoom : effectiveZoom;
      const step = base <= 0.35 ? 0.05 : base <= 0.65 ? 0.1 : 0.15;
      return { mode: 'manual', zoom: Math.max(0.1, Number((base - step).toFixed(2))) };
    });
  };

  const handleZoomIn = () => {
    setLocalZoomOverride((cur) => {
      const base = cur ? cur.zoom : effectiveZoom;
      const step = base < 0.35 ? 0.05 : base < 0.65 ? 0.1 : 0.15;
      return { mode: 'manual', zoom: Math.min(1.5, Number((base + step).toFixed(2))) };
    });
  };

  const handleToggleFit = () => {
    if (isZoomedOutToFit) {
      setLocalZoomOverride({ mode: 'manual', zoom: 1 });
    } else {
      setLocalZoomOverride({ mode: 'fit', zoom: fitZoom });
    }
  };

  const layoutKey = `${preferences.columns}-${cardWidthPx}-${preferences.showTranslations}-${preferences.showTags}-${
    practiceMode ? 'p' : 'e'
  }-${revealedWordIds.size}-${effectiveZoom.toFixed(3)}-${verse.words
    .map(
      (w) =>
        `${w.id}:${w.tags.length}:${w.showTranslation ? 1 : 0}:${w.customTranslation || ''}:${
          w.morphemes?.length || 0
        }:${w.irab || ''}`
    )
    .join('|')}-${verse.links.length}`;

  const classifiedCount = verse.words.filter(
    (w) => getWordPosList(w).length > 0 || w.tags.length > 0
  ).length;
  const showGroupsBar =
    !practiceMode && (preferences.showGroups ?? true) && groups.length > 0;
  const showArrowsOverlay = !practiceMode && preferences.showArrows;

  return (
    <section
      id={`verse-${verse.id}`}
      className="border-b border-[#dde4e8] py-3.5 sm:py-6 last:border-b-0 dark:border-[#1c2830]"
    >
      {/* Verse Header Bar */}
      <div className="mb-2.5 sm:mb-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#11191f] dark:text-[#dce6ec]">
            {verse.verseKey}
          </span>
          <span className="text-[11px] sm:text-xs text-[#647886] dark:text-[#78909e]">
            {classifiedCount}/{verse.words.length}
            <span className="hidden sm:inline"> analyzed</span>
            {verse.links.length > 0 ? ` · ${verse.links.length} links` : ''}
            {groups.length > 0 ? ` · ${groups.length} brackets` : ''}
          </span>
        </div>

        {/* Verse-Level Action Icons */}
        <div className="flex flex-wrap items-center gap-0.5 sm:gap-1 text-[#5e7280] dark:text-[#849aa8]">
          {!practiceMode && (
            <div className="mr-0.5 sm:mr-1 inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onOpenRealAnalysis(verse.id, 'reference')}
                title="View scholar-verified Quranic Arabic Corpus analysis, compare your work, or apply to canvas"
                aria-label={`View real analysis for verse ${verse.verseKey}`}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-600/30 bg-teal-500/10 px-2 py-1 text-[11px] sm:px-2.5 sm:text-xs font-semibold text-[#0f766e] transition-colors hover:border-teal-600/50 hover:bg-teal-500/15 dark:border-teal-400/30 dark:bg-teal-400/10 dark:text-[#2dd4bf] dark:hover:bg-teal-400/15 cursor-pointer"
              >
                <BookCheck className="h-3.5 w-3.5" />
                <span>
                  <span className="hidden sm:inline">Real </span>Analysis
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpenRealAnalysis(verse.id, 'tree')}
                title="Open Quranic Arabic Corpus Syntax Tree diagram"
                aria-label={`Open syntax tree for verse ${verse.verseKey}`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#cfd9df] bg-[#ffffff] px-1.5 py-1 sm:px-2 text-[11px] sm:text-xs font-semibold text-[#304351] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#263742] dark:bg-[#131e25] dark:text-[#b4c6d1] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Tree</span>
              </button>
            </div>
          )}

          {/* Per-Verse Zoom Out / Fit / Zoom In Control */}
          <div
            role="group"
            aria-label={`Zoom controls for verse ${verse.verseKey}`}
            className="mr-0.5 sm:mr-1 inline-flex items-center rounded-lg border border-[#cfd9df] bg-[#f6f8f9] p-0.5 dark:border-[#263742] dark:bg-[#0d1317]"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={effectiveZoom <= 0.101}
              title="Zoom out this verse to see all words, brackets & arrows"
              aria-label={`Zoom out verse ${verse.verseKey}`}
              className="rounded-md p-1 text-[#5e7280] transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-35 dark:text-[#849aa8] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToggleFit}
              title={
                isZoomedOutToFit
                  ? `Fitted at ${Math.round(effectiveZoom * 100)}% — click to view at 100%`
                  : 'Zoom out to fit the entire verse on screen'
              }
              aria-label={isZoomedOutToFit ? `Reset verse ${verse.verseKey} zoom to 100%` : `Fit verse ${verse.verseKey} on screen`}
              className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isZoomedOutToFit
                  ? 'bg-teal-500/15 text-[#0f766e] dark:bg-teal-400/15 dark:text-[#2dd4bf]'
                  : 'text-[#3b4e5c] hover:bg-[#e9f0f3] dark:text-[#b4c6d1] dark:hover:bg-[#19252d]'
              }`}
            >
              {isZoomedOutToFit ? `Fit ${Math.round(effectiveZoom * 100)}%` : `${Math.round(effectiveZoom * 100)}%`}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={effectiveZoom >= 1.499}
              title="Zoom in this verse for easier reading"
              aria-label={`Zoom in verse ${verse.verseKey}`}
              className="rounded-md p-1 text-[#5e7280] transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-35 dark:text-[#849aa8] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleVerseFullText(verse.id)}
            title="Show or hide full verse & translation"
            aria-label="Toggle full verse text"
            className={`rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer ${
              verse.showFullVerse ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => onPlayAudio(`verse-${verse.id}`, verse.audioUrl)}
            disabled={!verse.audioUrl}
            title={verse.audioUrl ? 'Play full verse recitation' : 'Verse audio unavailable for custom text'}
            aria-label="Play full verse audio"
            className={`rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-30 dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed ${
              playingAudioId === `verse-${verse.id}` ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleVerseAllTranslations(verse.id)}
            title="Reveal or hide all word translations in this verse"
            aria-label="Toggle verse word translations"
            className="rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          {!practiceMode && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (isLinkingInThisVerse && linkingFrom) {
                    onWordLinkClick(verse.id, linkingFrom.wordId);
                  } else if (verse.words[0]) {
                    onWordLinkClick(verse.id, verse.words[0].id);
                  }
                }}
                title={isLinkingInThisVerse ? 'Cancel linking mode' : 'Connect words with syntax arrow'}
                aria-label={isLinkingInThisVerse ? 'Cancel linking mode' : 'Start linking words'}
                className={`rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer ${
                  isLinkingInThisVerse ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
                }`}
              >
                <Link2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={() => onToggleGroupingMode(verse.id)}
                title={
                  isGroupingInThisVerse
                    ? 'Cancel phrase bracket selection'
                    : 'Group words into a nested phrase or clause bracket'
                }
                aria-label="Group words into clause bracket"
                className={`rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer ${
                  isGroupingInThisVerse ? 'text-violet-600 dark:text-violet-400' : ''
                }`}
              >
                <Brackets className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </>
          )}

          {/* Export Verse Diagram as PNG / SVG */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              title="Export verse diagram as PNG or SVG image"
              aria-label="Export verse diagram image"
              className={`rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer ${
                exportMenuOpen ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
              }`}
            >
              <ImageDown className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            {exportMenuOpen && (
              <div className="absolute top-full right-0 z-40 mt-1.5 w-44 rounded-xl border border-[#cfd9df] bg-[#ffffff] p-1 shadow-xl dark:border-[#2a3b45] dark:bg-[#131d23]">
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportVerseImage(verse, 'png');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#11191f] transition-colors hover:bg-[#edf2f4] dark:text-[#e6edf2] dark:hover:bg-[#1d2b34] cursor-pointer"
                >
                  <span>Download PNG</span>
                  <span className="font-mono-tabular text-[10px] text-[#647886]">2× HD</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportVerseImage(verse, 'svg');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#11191f] transition-colors hover:bg-[#edf2f4] dark:text-[#e6edf2] dark:hover:bg-[#1d2b34] cursor-pointer"
                >
                  <span>Download SVG</span>
                  <span className="font-mono-tabular text-[10px] text-[#647886]">Vector</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onResetVerse(verse.id)}
            title="Clear all annotations, links & brackets in this verse"
            aria-label="Reset verse"
            className="rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-amber-600 dark:hover:bg-[#19252d] dark:hover:text-amber-400 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => onCollapseVerse(verse.id)}
            title="Collapse verse"
            aria-label="Collapse verse"
            className="rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-[#11191f] dark:hover:bg-[#19252d] dark:hover:text-[#eef3f6] cursor-pointer"
          >
            <ChevronUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => onRemoveVerse(verse.id)}
            title="Remove verse from canvas"
            aria-label="Remove verse"
            className="rounded-lg p-1 sm:p-1.5 transition-colors hover:bg-[#e9f0f3] hover:text-rose-600 dark:hover:bg-[#19252d] dark:hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Inline Bracket Selection Banner */}
      {isGroupingInThisVerse && groupingDraft && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-800 dark:border-violet-400/35 dark:text-violet-200">
          <span>
            Click words in this verse to include in your phrase/clause bracket (
            <span className="font-mono-tabular font-semibold">{groupingDraft.wordIds.length}</span>{' '}
            selected)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelGroupingMode}
              className="rounded-lg border border-violet-500/35 px-2.5 py-1 text-[11px] font-medium hover:bg-violet-500/15 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={groupingDraft.wordIds.length === 0}
              onClick={onConfirmGroupSelection}
              className="rounded-lg bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-violet-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              Label Bracket
            </button>
          </div>
        </div>
      )}

      {/* Optional Full Verse Reading Strip */}
      {verse.showFullVerse && (
        <div className="mb-3 sm:mb-5 rounded-xl border border-[#dde4e8] bg-[#ffffff] px-3 py-2.5 sm:px-5 sm:py-4 dark:border-[#1f2c34] dark:bg-[#11191f]">
          <p
            dir="rtl"
            className="font-quran text-right text-lg sm:text-2xl leading-[2] sm:leading-[2.3] text-[#11191f] dark:text-[#f0f5f8]"
          >
            {verse.fullText}
          </p>
          {verse.translationText && (
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm leading-relaxed text-[#4f6370] dark:text-[#96aab7]">
              {verse.translationText}
            </p>
          )}
        </div>
      )}

      {/* Unified Horizontal RTL Tarkeeb Canvas: Nested Brackets + Word Cards + Sweeping Arrows aligned 1:1 */}
      <div ref={scrollViewportRef} dir="rtl" className="overflow-x-auto pb-2">
        <div
          dir="ltr"
          className="relative"
          style={{
            width: unscaledSize.w > 0 ? `${Math.ceil(unscaledSize.w * effectiveZoom)}px` : '100%',
            height: unscaledSize.h > 0 ? `${Math.ceil(unscaledSize.h * effectiveZoom)}px` : undefined,
            minHeight: unscaledSize.h > 0 ? `${Math.ceil(unscaledSize.h * effectiveZoom)}px` : undefined,
            marginLeft: isOverflowing ? '0px' : 'auto',
            marginRight: isOverflowing ? '0px' : 'auto',
          }}
        >
          <div
            ref={ribbonRef}
            dir="rtl"
            className="w-max"
            style={{
              transform: `scale(${effectiveZoom})`,
              transformOrigin: 'top left',
            }}
          >
            {showGroupsBar && (
              <VerseGroupsBar
                words={verse.words}
                groups={groups}
                hoveredGroupId={activeHoveredGroupId}
                cardWidthPx={cardWidthPx}
                gapPx={cardGapPx}
                onHoverGroup={(id) => {
                  setLocalHoveredGroupId(id);
                  onHoverGroup(id);
                }}
                onEditGroup={(group) => onEditGroup(verse.id, group)}
                onDeleteGroup={(groupId) => onDeleteGroup(verse.id, groupId)}
                onSelectWord={(wordId) => onSelectWord(verse.id, wordId)}
              />
            )}

            <div
              ref={gridContainerRef}
              dir="rtl"
              className="relative w-max px-3"
              style={{
                paddingBottom:
                  verse.links.length > 0 && showArrowsOverlay ? `${arrowExtraBottom}px` : '8px',
              }}
            >
            <div
              dir="rtl"
              style={{ gap: `${cardGapPx}px` }}
              className="flex flex-nowrap items-stretch"
            >
              {verse.words.map((word, idx) => {
                const isConnectedToHoveredLink =
                  activeHoveredLink !== null &&
                  (activeHoveredLink.fromWordId === word.id || activeHoveredLink.toWordId === word.id);
                const isMemberOfHoveredGroup =
                  activeHoveredGroup !== null && activeHoveredGroup.wordIds.includes(word.id);

                const hasSpotlight = activeHoveredLink !== null || activeHoveredGroup !== null;
                const isSpotlighted = isConnectedToHoveredLink || isMemberOfHoveredGroup;
                const isDimmed = hasSpotlight && !isSpotlighted;

                return (
                  <div
                    key={word.id}
                    style={{ width: `${cardWidthPx}px` }}
                    className="flex shrink-0 flex-col min-w-0"
                  >
                    <WordCard
                      word={word}
                      wordNumber={idx + 1}
                      verseId={verse.id}
                      globalShowTranslations={preferences.showTranslations}
                      globalShowTags={preferences.showTags}
                      isSelected={selectedWordId === word.id}
                      isLinkSource={linkingFrom?.verseId === verse.id && linkingFrom?.wordId === word.id}
                      isLinkingMode={isLinkingInThisVerse}
                      isGroupingMode={isGroupingInThisVerse}
                      isGroupSelected={Boolean(isGroupingInThisVerse && groupingDraft?.wordIds.includes(word.id))}
                      isSpotlighted={isSpotlighted}
                      isDimmed={isDimmed}
                      linkCount={linkCountByWord.get(word.id) || 0}
                      isPlayingAudio={playingAudioId === `word-${word.id}`}
                      practiceMode={practiceMode}
                      isPracticeRevealed={revealedWordIds.has(word.id)}
                      practiceGuess={practiceGuesses[word.id] ?? []}
                      cardRef={(el) => {
                        if (el) {
                          cardRefs.current.set(word.id, el);
                        } else {
                          cardRefs.current.delete(word.id);
                        }
                      }}
                      onSelect={() => onSelectWord(verse.id, word.id)}
                      onToggleGroupWord={() => onToggleGroupWord(verse.id, word.id)}
                      onTogglePos={(pos) => onToggleWordPos(verse.id, word.id, pos)}
                      onPracticeGuessPos={(pos) => onPracticeGuessPos(word.id, pos)}
                      onPracticeRevealWord={() => onPracticeRevealWord(word.id)}
                      onAddTag={(tag) => onAddWordTag(verse.id, word.id, tag)}
                      onRemoveTag={(tagId) => onRemoveWordTag(verse.id, word.id, tagId)}
                      onToggleTranslation={() => onToggleWordTranslation(verse.id, word.id)}
                      onUpdateCustomTranslation={(val) => onUpdateWordCustomTranslation(verse.id, word.id, val)}
                      onStartOrCompleteLink={() => onWordLinkClick(verse.id, word.id)}
                      onOpenSplitter={() => onOpenWordSplitter(verse.id, word.id)}
                      onPlayAudio={() => onPlayAudio(`word-${word.id}`, word.audioUrl)}
                      onResetWord={() => onResetWord(verse.id, word.id)}
                    />
                  </div>
                );
              })}
            </div>

            {showArrowsOverlay && verse.links.length > 0 && (
              <VerseArrowsOverlay
                containerRef={gridContainerRef}
                cardRefs={cardRefs}
                links={verse.links}
                hoveredLinkId={activeHoveredLinkId}
                layoutKey={layoutKey}
                onRequiredBottomChange={setArrowExtraBottom}
                onHoverLink={(id) => {
                  setLocalHoveredLinkId(id);
                  onHoverLink(id);
                }}
                onEditLink={(link) => onEditLink(verse.id, link)}
                onFlipLink={(linkId) => onFlipLink(verse.id, linkId)}
                onDeleteLink={(linkId) => onDeleteLink(verse.id, linkId)}
              />
            )}
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
