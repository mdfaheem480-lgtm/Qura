import React, { useMemo, useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  Eye,
  Link2,
  Plus,
  RotateCcw,
  Search,
  SplitSquareHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import { IRAB_OPTIONS, POS_OPTIONS, ROLE_CATEGORIES, ROLE_PRESETS } from '../data/grammarTaxonomy';
import { lookupBuiltinSarf } from '../data/sarfLexicon';
import {
  AnalysisTag,
  PartOfSpeech,
  RoleCategory,
  WordItem,
  getWordPosList,
} from '../types/tarkeeb';

interface WordCardProps {
  word: WordItem;
  wordNumber?: number;
  verseId: string;
  globalShowTranslations: boolean;
  globalShowTags: boolean;
  isSelected: boolean;
  isLinkSource: boolean;
  isLinkingMode: boolean;
  isGroupingMode: boolean;
  isGroupSelected: boolean;
  isSpotlighted: boolean;
  isDimmed: boolean;
  linkCount: number;
  isPlayingAudio: boolean;
  practiceMode: boolean;
  isPracticeRevealed: boolean;
  practiceGuess?: PartOfSpeech[];
  cardRef: (el: HTMLDivElement | null) => void;
  onSelect: () => void;
  onToggleGroupWord: () => void;
  onTogglePos: (pos: PartOfSpeech) => void;
  onPracticeGuessPos: (pos: PartOfSpeech) => void;
  onPracticeRevealWord: () => void;
  onAddTag: (tag: AnalysisTag) => void;
  onRemoveTag: (tagId: string) => void;
  onToggleTranslation: () => void;
  onUpdateCustomTranslation: (value: string) => void;
  onStartOrCompleteLink: () => void;
  onOpenSplitter: () => void;
  onPlayAudio: () => void;
  onResetWord: () => void;
}

export function WordCard({
  word,
  wordNumber,
  globalShowTranslations,
  globalShowTags,
  isSelected,
  isLinkSource,
  isLinkingMode,
  isGroupingMode,
  isGroupSelected,
  isSpotlighted,
  isDimmed,
  linkCount,
  isPlayingAudio,
  practiceMode,
  isPracticeRevealed,
  practiceGuess,
  cardRef,
  onSelect,
  onToggleGroupWord,
  onTogglePos,
  onPracticeGuessPos,
  onPracticeRevealWord,
  onAddTag,
  onRemoveTag,
  onToggleTranslation,
  onUpdateCustomTranslation,
  onStartOrCompleteLink,
  onOpenSplitter,
  onPlayAudio,
  onResetWord,
}: WordCardProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<RoleCategory | 'all'>('all');
  const [customArabic, setCustomArabic] = useState('');
  const [customEnglish, setCustomEnglish] = useState('');
  const [editingTranslation, setEditingTranslation] = useState(false);
  const [draftTranslation, setDraftTranslation] = useState(
    word.customTranslation ?? word.fetchedTranslation ?? ''
  );
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const addAnalysisBtnRef = useRef<HTMLButtonElement | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const updatePos = () => {
      const btn = addAnalysisBtnRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const popW = 296;
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, r.left));
      const spaceBelow = window.innerHeight - r.bottom;
      const top = spaceBelow >= 340 ? r.bottom + 6 : Math.max(12, r.top - 340);
      setPopoverCoords({ top, left });
    };
    updatePos();
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        addAnalysisBtnRef.current &&
        !addAnalysisBtnRef.current.contains(e.target as Node)
      ) {
        setPickerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [pickerOpen]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ROLE_PRESETS.filter((preset) => {
      if (activeCategory !== 'all' && preset.category !== activeCategory) return false;
      if (!q) return true;
      return (
        preset.arabic.includes(q) ||
        preset.english.toLowerCase().includes(q) ||
        preset.hint.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory]);

  const isMasked = practiceMode && !isPracticeRevealed;
  const irabMeta = word.irab ? IRAB_OPTIONS.find((item) => item.id === word.irab) : null;
  const effectiveSarf = word.sarf || lookupBuiltinSarf(word.text);
  const translationVisible = !isMasked && (word.showTranslation ?? globalShowTranslations);
  const displayTranslation = word.customTranslation || word.fetchedTranslation;

  // Determine multi-select POS & practice quiz status when masked
  const selectedPosList = getWordPosList(word);
  const guessList = practiceGuess || [];
  const hasSavedPos = selectedPosList.length > 0;
  const setsEqual =
    guessList.length > 0 &&
    guessList.length === selectedPosList.length &&
    guessList.every((p) => selectedPosList.includes(p));
  const guessCorrect = guessList.length > 0 && hasSavedPos && setsEqual;
  const guessWrong = guessList.length > 0 && hasSavedPos && !setsEqual;

  // Card border & subtle tint by POS (masked in practice mode until revealed!)
  const visiblePosList = isMasked ? [] : selectedPosList;
  const visiblePos = visiblePosList.length === 1 ? visiblePosList[0] : null;
  const posBorderClass =
    visiblePosList.length > 1
      ? 'border-teal-600/60 bg-teal-500/[0.03] dark:border-teal-400/55 dark:bg-teal-500/[0.05]'
      : visiblePos === 'ism'
        ? 'border-emerald-600/60 bg-emerald-500/[0.03] dark:border-emerald-500/55 dark:bg-emerald-500/[0.05]'
        : visiblePos === 'fil'
          ? 'border-amber-600/60 bg-amber-500/[0.03] dark:border-amber-500/55 dark:bg-amber-500/[0.05]'
          : visiblePos === 'harf'
            ? 'border-sky-600/60 bg-sky-500/[0.03] dark:border-sky-500/55 dark:bg-sky-500/[0.05]'
            : 'border-[#d6dfe4] bg-[#ffffff] dark:border-[#223039] dark:bg-[#131b20]';

  const selectionRingClass = isGroupSelected
    ? 'ring-2 ring-violet-500 border-violet-500 dark:ring-violet-400 dark:border-violet-400'
    : isLinkSource
      ? 'ring-2 ring-teal-500 border-teal-500 dark:ring-teal-400 dark:border-teal-400'
      : isSpotlighted
        ? 'ring-2 ring-teal-500/70 dark:ring-teal-400/70'
        : isSelected
          ? 'ring-1 ring-teal-600/60 border-teal-600/60 dark:ring-teal-400/60 dark:border-teal-400/60'
          : isLinkingMode || isGroupingMode
            ? 'hover:border-teal-500 hover:ring-1 hover:ring-teal-500/50 dark:hover:border-teal-400'
            : 'hover:border-[#b8c6cf] dark:hover:border-[#324652]';

  const handleCardClick = () => {
    if (isGroupingMode) {
      onToggleGroupWord();
    } else if (isLinkingMode) {
      onStartOrCompleteLink();
    } else {
      onSelect();
    }
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const ar = customArabic.trim();
    const en = customEnglish.trim();
    if (!ar && !en) return;
    onAddTag({
      id: `tag-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      arabic: ar || en,
      english: en || ar,
      category: 'custom',
    });
    setCustomArabic('');
    setCustomEnglish('');
    setPickerOpen(false);
  };

  const commitTranslation = () => {
    onUpdateCustomTranslation(draftTranslation.trim());
    setEditingTranslation(false);
  };

  return (
    <div
      dir="ltr"
      className={`group/word relative flex h-full flex-col transition-opacity duration-150 ${
        isDimmed ? 'opacity-35' : 'opacity-100'
      }`}
    >
      {/* Top Strip: Word Number + POS Quick Selectors (فعل · اسم · حرف) & Micro-Action Icons */}
      <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
        {/* POS Toggles (interactive self-check in Practice Mode) */}
        <div className="flex items-center gap-2" role="group" aria-label={`Part of speech for ${word.text}`}>
          {wordNumber !== undefined && (
            <span
              title={`Word ${wordNumber}`}
              className="font-mono-tabular inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-[#e6edf1] px-1 text-[9.5px] font-semibold text-[#334856] dark:bg-[#1a2730] dark:text-[#b7c8d3]"
            >
              {wordNumber}
            </span>
          )}
          {POS_OPTIONS.map((opt) => {
            const active = isMasked
              ? guessList.includes(opt.id)
              : selectedPosList.includes(opt.id);
            const activeColor =
              opt.id === 'ism'
                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                : opt.id === 'fil'
                  ? 'text-amber-700 dark:text-amber-400 font-semibold'
                  : 'text-sky-700 dark:text-sky-400 font-semibold';
            return (
              <button
                key={opt.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isMasked) {
                    onPracticeGuessPos(opt.id);
                  } else {
                    onTogglePos(opt.id);
                  }
                }}
                title={
                  isMasked
                    ? `Test your guess: ${opt.arabic} (${opt.english})`
                    : `${opt.arabic} — ${opt.english}`
                }
                aria-pressed={active}
                className={`relative flex items-center gap-0.5 pt-2.5 pb-0.5 transition-colors cursor-pointer ${
                  active
                    ? activeColor
                    : 'text-[#6c7f8c] hover:text-[#1e2d37] dark:text-[#6e8492] dark:hover:text-[#cddbe4]'
                }`}
              >
                {active && (
                  <Check
                    className="absolute top-0 left-1/2 h-3 w-3 -translate-x-1/2 stroke-[2.75]"
                    aria-hidden="true"
                  />
                )}
                <span className="font-arabic-ui text-[14px] leading-none">{opt.arabic}</span>
              </button>
            );
          })}
        </div>

        {/* Functional Micro-Actions */}
        <div className="flex items-center gap-0.5 text-[#667a87] dark:text-[#78909e]">
          {isMasked ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayAudio();
                }}
                disabled={!word.audioUrl}
                title="Listen to word pronunciation"
                aria-label="Play word pronunciation"
                className={`rounded-md p-1 transition-colors hover:bg-[#e6eef2] hover:text-[#11191f] disabled:opacity-30 dark:hover:bg-[#1c2931] dark:hover:text-[#eef3f6] cursor-pointer ${
                  isPlayingAudio ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPracticeRevealWord();
                }}
                title="Reveal saved analysis"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#0f766e] transition-colors hover:bg-teal-500/10 dark:text-[#2dd4bf] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Reveal</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect();
                }}
                title="Inspect word I'rab, Root & Sarf"
                aria-label="Inspect word details"
                className={`rounded-md p-1 transition-colors hover:bg-[#e6eef2] hover:text-[#11191f] dark:hover:bg-[#1c2931] dark:hover:text-[#eef3f6] cursor-pointer ${
                  isSelected ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayAudio();
                }}
                disabled={!word.audioUrl}
                title={word.audioUrl ? 'Listen to word pronunciation (A)' : 'Audio unavailable for custom text'}
                aria-label="Play word pronunciation"
                className={`rounded-md p-1 transition-colors hover:bg-[#e6eef2] hover:text-[#11191f] disabled:opacity-30 dark:hover:bg-[#1c2931] dark:hover:text-[#eef3f6] cursor-pointer disabled:cursor-not-allowed ${
                  isPlayingAudio ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSplitter();
                }}
                title="Inspect & split morphemes (S)"
                aria-label="Inspect and split word morphemes"
                className={`inline-flex rounded-md p-1 transition-colors hover:bg-[#e6eef2] hover:text-[#11191f] dark:hover:bg-[#1c2931] dark:hover:text-[#eef3f6] cursor-pointer ${
                  word.morphemes && word.morphemes.length > 1 ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartOrCompleteLink();
                }}
                title={
                  isLinkSource
                    ? 'Cancel arrow connection'
                    : isLinkingMode
                      ? 'Connect arrow to this word'
                      : 'Draw relationship arrow from this word (L)'
                }
                aria-label="Connect syntax arrow"
                className={`inline-flex items-center gap-0.5 rounded-md px-1 py-1 transition-colors hover:bg-[#e6eef2] hover:text-[#11191f] dark:hover:bg-[#1c2931] dark:hover:text-[#eef3f6] cursor-pointer ${
                  isLinkSource || linkCount > 0 ? 'text-[#0f766e] dark:text-[#2dd4bf]' : ''
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                {linkCount > 0 && <span className="font-mono-tabular text-[11px] font-medium">{linkCount}</span>}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetWord();
                }}
                title="Clear annotations on this word"
                aria-label="Reset word annotations"
                className="inline-flex rounded-md p-1 opacity-65 transition-all hover:bg-[#e6eef2] hover:text-rose-600 hover:opacity-100 dark:hover:bg-[#1c2931] dark:hover:text-rose-400 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Word Card Surface */}
      <div
        ref={cardRef}
        onClick={handleCardClick}
        className={`relative flex flex-1 flex-col rounded-xl border transition-all duration-150 ${posBorderClass} ${selectionRingClass} ${
          isLinkingMode || isGroupingMode ? 'cursor-crosshair' : 'cursor-pointer'
        }`}
      >
        {/* Mode Helper Strips */}
        {isLinkSource && (
          <div className="rounded-t-xl border-b border-teal-500/30 bg-teal-500/10 px-3 py-1 text-center text-[11px] font-medium text-[#0f766e] dark:text-[#2dd4bf]">
            Source selected — click another word to connect
          </div>
        )}
        {isGroupingMode && isGroupSelected && (
          <div className="rounded-t-xl border-b border-violet-500/30 bg-violet-500/10 px-3 py-1 text-center text-[11px] font-medium text-violet-700 dark:text-violet-300">
            Selected for phrase bracket
          </div>
        )}

        {/* Arabic Word / Morpheme Display Area */}
        <div className="flex min-h-[104px] flex-col items-center justify-center px-3 pt-4 pb-2">
          {!isMasked && word.morphemes && word.morphemes.length > 1 ? (
            <div dir="rtl" className="flex flex-nowrap items-center justify-center gap-1.5">
              {word.morphemes.map((m) => {
                const mTone =
                  m.pos === 'ism'
                    ? 'border-emerald-600/45 text-emerald-700 dark:border-emerald-500/45 dark:text-emerald-300'
                    : m.pos === 'fil'
                      ? 'border-amber-600/45 text-amber-700 dark:border-amber-500/45 dark:text-amber-300'
                      : m.pos === 'harf'
                        ? 'border-sky-600/45 text-sky-700 dark:border-sky-500/45 dark:text-sky-300'
                        : 'border-[#cfd9df] text-[#11191f] dark:border-[#2a3b45] dark:text-[#eef3f6]';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col items-center rounded-lg border bg-[#f8fafb] px-2 py-1 dark:bg-[#0e1519] ${mTone}`}
                  >
                    <span className="font-quran text-[24px] leading-[1.75]">{m.text}</span>
                    {(m.pos || m.roleArabic) && (
                      <span className="font-arabic-ui text-[10.5px] opacity-85 leading-tight whitespace-nowrap">
                        {m.roleArabic || (m.pos === 'ism' ? 'اسم' : m.pos === 'fil' ? 'فعل' : 'حرف')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              dir="rtl"
              className="font-quran select-text text-center text-[32px] leading-normal font-normal text-[#11191f] dark:text-[#f0f5f8]"
            >
              {word.text}
            </div>
          )}

          {/* Practice Mode Self-Check Feedback OR Quiet Metadata Line (Transliteration · I'rab · Root) */}
          {isMasked ? (
            <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px]">
              {guessCorrect && (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  ✓ Correct match
                </span>
              )}
              {guessWrong && (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  Try again or click Reveal
                </span>
              )}
              {!practiceGuess && (
                <span className="text-[#6c7f8c] dark:text-[#6e8492]">
                  {hasSavedPos
                    ? 'Test POS above or reveal saved Tarkeeb'
                    : 'No saved POS yet — click Reveal'}
                </span>
              )}
            </div>
          ) : (
            (irabMeta || word.transliteration || effectiveSarf?.root) && (
              <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 text-[9.5px] sm:text-[11px] text-[#607482] dark:text-[#7e95a3]">
                {word.transliteration && <span className="italic truncate max-w-full">{word.transliteration}</span>}
                {word.transliteration && irabMeta && <span className="hidden sm:inline" aria-hidden="true">·</span>}
                {irabMeta && (
                  <span className="font-medium text-[#2c3f4c] dark:text-[#b9cbd6]">
                    <span className="font-arabic-ui text-[10px] sm:text-xs">{irabMeta.arabic}</span>
                    <span className="hidden sm:inline"> {irabMeta.english.split(' ')[0]}</span>
                  </span>
                )}
                {(word.transliteration || irabMeta) && effectiveSarf?.root && (
                  <span aria-hidden="true">·</span>
                )}
                {effectiveSarf?.root && (
                  <span title="Arabic Root Letters" className="font-arabic-ui text-[10px] sm:text-xs text-[#0f766e] dark:text-[#2dd4bf]">
                    {effectiveSarf.root}
                  </span>
                )}
              </div>
            )
          )}
        </div>

        {/* Analysis Roles & "+ Add analysis" Row (Hidden while masked in Practice Mode) */}
        {!isMasked && globalShowTags && (
          <div className="relative flex flex-wrap items-center gap-1.5 px-3 pb-2.5">
            {word.tags.map((tag) => (
              <span
                key={tag.id}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#d6dfe4] bg-[#f4f7f9] px-2 py-0.5 text-[11px] text-[#1f303b] dark:border-[#253640] dark:bg-[#0f171c] dark:text-[#d5e1e8]"
              >
                <span className="font-arabic-ui truncate text-[13px] font-medium text-[#0f766e] dark:text-[#2dd4bf]">
                  {tag.arabic}
                </span>
                <span className="text-[#5d717f] dark:text-[#869ca9]">{tag.english.split(' (')[0]}</span>
                <button
                  type="button"
                  onClick={() => onRemoveTag(tag.id)}
                  aria-label={`Remove ${tag.english}`}
                  className="ml-0.5 text-[#798d9a] transition-colors hover:text-rose-500 cursor-pointer shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}

            <button
              ref={addAnalysisBtnRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPickerOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#5c707e] transition-colors hover:bg-[#ebf1f4] hover:text-[#11191f] dark:text-[#7c92a0] dark:hover:bg-[#1a262e] dark:hover:text-[#e6edf2] cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Add analysis</span>
            </button>

            {/* Searchable Tarkeeb Role Picker Popover (portaled to body so horizontal scroll never clips it) */}
            {pickerOpen &&
              popoverCoords &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={popoverRef}
                  onClick={(e) => e.stopPropagation()}
                  style={{ top: `${popoverCoords.top}px`, left: `${popoverCoords.left}px`, width: '296px' }}
                  className="fixed z-50 rounded-xl border border-[#cfd9df] bg-[#ffffff] p-3 shadow-2xl dark:border-[#2a3b45] dark:bg-[#131d23]"
                >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#11191f] dark:text-[#eef3f6]">
                    Add Grammatical Role
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    aria-label="Close role picker"
                    className="rounded p-0.5 text-[#667a87] hover:text-[#11191f] dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Search Box */}
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#738794]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search مفعول, Mubtada, Idafah..."
                    autoFocus
                    className="w-full rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] py-1.5 pr-2.5 pl-8 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0d1317] dark:text-[#eef3f6]"
                  />
                </div>

                {/* Category Filter Tabs */}
                <div className="mb-2 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      activeCategory === 'all'
                        ? 'bg-[#0f766e] text-white dark:bg-[#14b8a6] dark:text-[#081214]'
                        : 'bg-[#eff4f6] text-[#536673] dark:bg-[#19252c] dark:text-[#96aab7]'
                    }`}
                  >
                    All
                  </button>
                  {ROLE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        activeCategory === cat.id
                          ? 'bg-[#0f766e] text-white dark:bg-[#14b8a6] dark:text-[#081214]'
                          : 'bg-[#eff4f6] text-[#536673] dark:bg-[#19252c] dark:text-[#96aab7]'
                      }`}
                    >
                      {cat.english.split(' ')[0]}
                    </button>
                  ))}
                </div>

                {/* Scrollable Presets List */}
                <div className="max-h-44 space-y-0.5 overflow-y-auto pr-1">
                  {filteredPresets.map((preset) => {
                    const alreadyAdded = word.tags.some((t) => t.arabic === preset.arabic);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => {
                          onAddTag({
                            id: `tag-${preset.id}-${Date.now()}`,
                            arabic: preset.arabic,
                            english: preset.english,
                            category: preset.category,
                          });
                          setPickerOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#f0f5f7] disabled:opacity-40 dark:hover:bg-[#1b2830] cursor-pointer disabled:cursor-default"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-[#1b2a34] dark:text-[#e3ecf1]">
                            {preset.english}
                          </div>
                          <div className="truncate text-[10px] text-[#6a7e8b] dark:text-[#7c92a0]">
                            {preset.hint}
                          </div>
                        </div>
                        <span className="font-arabic-ui shrink-0 text-sm font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                          {preset.arabic}
                        </span>
                      </button>
                    );
                  })}
                  {filteredPresets.length === 0 && (
                    <p className="py-3 text-center text-xs text-[#6c7f8c]">No matching grammatical roles.</p>
                  )}
                </div>

                {/* Custom Role Form */}
                <form
                  onSubmit={handleAddCustomTag}
                  className="mt-2.5 flex items-center gap-1.5 border-t border-[#e1e8ec] pt-2.5 dark:border-[#22313a]"
                >
                  <input
                    type="text"
                    dir="rtl"
                    value={customArabic}
                    onChange={(e) => setCustomArabic(e.target.value)}
                    placeholder="عربي"
                    className="font-arabic-ui w-20 rounded-md border border-[#d6dfe4] bg-[#f6f8f9] px-2 py-1 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0d1317] dark:text-[#eef3f6]"
                  />
                  <input
                    type="text"
                    value={customEnglish}
                    onChange={(e) => setCustomEnglish(e.target.value)}
                    placeholder="Custom English label"
                    className="min-w-0 flex-1 rounded-md border border-[#d6dfe4] bg-[#f6f8f9] px-2 py-1 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0d1317] dark:text-[#eef3f6]"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-[#0f766e] px-2 py-1 text-xs font-medium text-white hover:bg-[#0d655e] dark:bg-[#14b8a6] dark:text-[#081214] cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              </div>,
              document.body
            )}
          </div>
        )}

        {/* Translation Footer Strip OR Practice Reveal Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-auto flex items-center justify-between gap-2 rounded-b-xl border-t border-[#e4ebef] bg-[#f9fbfc] px-3 py-1.5 dark:border-[#1e2a32] dark:bg-[#10171c]"
        >
          {isMasked ? (
            <button
              type="button"
              onClick={onPracticeRevealWord}
              className="flex w-full items-center justify-center gap-1.5 text-[11px] font-semibold text-[#0f766e] transition-colors hover:opacity-80 dark:text-[#2dd4bf] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reveal saved Tarkeeb &amp; meaning</span>
            </button>
          ) : (
            <>
              {editingTranslation ? (
                <input
                  type="text"
                  value={draftTranslation}
                  onChange={(e) => setDraftTranslation(e.target.value)}
                  onBlur={commitTranslation}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitTranslation();
                    if (e.key === 'Escape') setEditingTranslation(false);
                  }}
                  placeholder="Enter word translation..."
                  autoFocus
                  className="w-full bg-transparent text-xs text-[#11191f] outline-none dark:text-[#e6edf2]"
                />
              ) : translationVisible ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftTranslation(displayTranslation || '');
                    setEditingTranslation(true);
                  }}
                  title="Click to edit translation"
                  className="min-w-0 flex-1 truncate text-left text-xs text-[#2d404d] transition-colors hover:text-[#0f766e] dark:text-[#c2d2dc] dark:hover:text-[#2dd4bf] cursor-pointer"
                >
                  {displayTranslation || 'Meaning...'}
                </button>
              ) : (
                <span className="truncate text-[11px] text-[#7c8f9c] dark:text-[#5d7280]">
                  Word meaning hidden
                </span>
              )}

              <button
                type="button"
                onClick={onToggleTranslation}
                title={translationVisible ? 'Hide meaning' : 'Show meaning'}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5c707e] transition-colors hover:text-[#11191f] dark:text-[#7c92a0] dark:hover:text-[#eef3f6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Translation</span>
                <span>{translationVisible ? '−' : '+'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
