import { useMemo } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  GitBranch,
  Link2,
  Pencil,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react';
import { IRAB_OPTIONS, NAHW_GUIDE_SECTIONS, POS_OPTIONS } from '../data/grammarTaxonomy';
import {
  IMPLIED_PRONOUNS,
  MORPHOLOGY_TYPES,
  VERB_FORMS,
  lookupBuiltinSarf,
} from '../data/sarfLexicon';
import {
  IrabCase,
  Morpheme,
  PartOfSpeech,
  PhraseGroup,
  SarfInfo,
  SyntaxLink,
  VerseBlockData,
  WordItem,
  getWordPosList,
} from '../types/tarkeeb';
import {
  buildMorphemesFromSlices,
  splitArabicClusters,
  suggestCliticSplits,
} from '../utils/arabicSplitter';

export type InspectorTab = 'word' | 'links' | 'nahw';

interface InspectorDeckProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  selectedVerse: VerseBlockData | null;
  selectedWord: WordItem | null;
  allVerses: VerseBlockData[];
  playingAudioId: string | null;
  onTogglePos: (verseId: string, wordId: string, pos: PartOfSpeech) => void;
  onSetIrab: (verseId: string, wordId: string, irab: IrabCase | null) => void;
  onUpdateNotes: (verseId: string, wordId: string, notes: string) => void;
  onUpdateMorphemes: (verseId: string, wordId: string, morphemes: Morpheme[] | undefined) => void;
  onUpdateSarf: (verseId: string, wordId: string, sarf: SarfInfo | undefined) => void;
  onStartLinkFromSelected: (verseId: string, wordId: string) => void;
  onPlayAudio: (id: string, url?: string) => void;
  onHoverLink: (linkId: string | null) => void;
  onEditLink: (verseId: string, link: SyntaxLink) => void;
  onFlipLink: (verseId: string, linkId: string) => void;
  onDeleteLink: (verseId: string, linkId: string) => void;
  onHoverGroup: (groupId: string | null) => void;
  onEditGroup: (verseId: string, group: PhraseGroup) => void;
  onDeleteGroup: (verseId: string, groupId: string) => void;
  onSelectWord: (verseId: string, wordId: string) => void;
}

export function InspectorDeck({
  activeTab,
  onChangeTab,
  selectedVerse,
  selectedWord,
  allVerses,
  playingAudioId,
  onTogglePos,
  onSetIrab,
  onUpdateNotes,
  onUpdateMorphemes,
  onUpdateSarf,
  onStartLinkFromSelected,
  onPlayAudio,
  onHoverLink,
  onEditLink,
  onFlipLink,
  onDeleteLink,
  onHoverGroup,
  onEditGroup,
  onDeleteGroup,
  onSelectWord,
}: InspectorDeckProps) {
  const clusters = useMemo(
    () => (selectedWord ? splitArabicClusters(selectedWord.text) : []),
    [selectedWord]
  );

  const cliticSuggestions = useMemo(
    () => (selectedWord ? suggestCliticSplits(selectedWord.text) : []),
    [selectedWord]
  );

  // Combine user-edited Sarf info with built-in Quranic Sarf lexicon fallback
  const builtinSarf = useMemo(
    () => (selectedWord ? lookupBuiltinSarf(selectedWord.text) : undefined),
    [selectedWord]
  );

  const activeSarf: SarfInfo = useMemo(() => {
    if (!selectedWord) return {};
    return {
      ...builtinSarf,
      ...(selectedWord.sarf || {}),
    };
  }, [selectedWord, builtinSarf]);

  // Find other words across all verses in this canvas sharing the same 3-letter root
  const matchingRootWords = useMemo(() => {
    const targetRoot = activeSarf.root?.replace(/\s+/g, '').trim();
    if (!targetRoot || !selectedWord) return [];
    const results: { verse: VerseBlockData; word: WordItem }[] = [];
    for (const v of allVerses) {
      for (const w of v.words) {
        if (w.id === selectedWord.id) continue;
        const wSarf = w.sarf || lookupBuiltinSarf(w.text);
        const wRoot = wSarf?.root?.replace(/\s+/g, '').trim();
        if (wRoot && wRoot === targetRoot) {
          results.push({ verse: v, word: w });
        }
      }
    }
    return results;
  }, [activeSarf.root, allVerses, selectedWord]);

  const updateSarfField = (patch: Partial<SarfInfo>) => {
    if (!selectedVerse || !selectedWord) return;
    const merged: SarfInfo = {
      ...activeSarf,
      ...patch,
    };
    onUpdateSarf(selectedVerse.id, selectedWord.id, merged);
  };

  // Derive current cut boundary indices from existing morphemes
  const activeCutIndices = useMemo(() => {
    const cuts = new Set<number>();
    if (!selectedWord?.morphemes || selectedWord.morphemes.length <= 1) return cuts;
    let cursor = 0;
    for (let i = 0; i < selectedWord.morphemes.length - 1; i++) {
      cursor += splitArabicClusters(selectedWord.morphemes[i].text).length;
      if (cursor > 0 && cursor < clusters.length) {
        cuts.add(cursor);
      }
    }
    return cuts;
  }, [selectedWord, clusters.length]);

  const toggleCutAt = (cutIndex: number) => {
    if (!selectedVerse || !selectedWord) return;
    const next = new Set(activeCutIndices);
    if (next.has(cutIndex)) {
      next.delete(cutIndex);
    } else {
      next.add(cutIndex);
    }
    if (next.size === 0) {
      onUpdateMorphemes(selectedVerse.id, selectedWord.id, undefined);
      return;
    }
    const sorted = Array.from(next).sort((a, b) => a - b);
    const slices: string[] = [];
    let prev = 0;
    for (const boundary of sorted) {
      slices.push(clusters.slice(prev, boundary).join(''));
      prev = boundary;
    }
    slices.push(clusters.slice(prev).join(''));
    onUpdateMorphemes(
      selectedVerse.id,
      selectedWord.id,
      buildMorphemesFromSlices(slices, selectedWord.morphemes)
    );
  };

  const applySuggestedSplit = (slices: string[]) => {
    if (!selectedVerse || !selectedWord) return;
    onUpdateMorphemes(
      selectedVerse.id,
      selectedWord.id,
      buildMorphemesFromSlices(slices, selectedWord.morphemes)
    );
  };

  const updateSingleMorpheme = (morphemeId: string, patch: Partial<Morpheme>) => {
    if (!selectedVerse || !selectedWord || !selectedWord.morphemes) return;
    const next = selectedWord.morphemes.map((m) =>
      m.id === morphemeId ? { ...m, ...patch } : m
    );
    onUpdateMorphemes(selectedVerse.id, selectedWord.id, next);
  };

  const allLinkEntries = useMemo(() => {
    return allVerses.flatMap((v) =>
      v.links.map((link) => ({
        verse: v,
        link,
        fromWord: v.words.find((w) => w.id === link.fromWordId),
        toWord: v.words.find((w) => w.id === link.toWordId),
      }))
    );
  }, [allVerses]);

  const allGroupEntries = useMemo(() => {
    return allVerses.flatMap((v) =>
      (v.groups || []).map((group) => ({
        verse: v,
        group,
        memberWords: group.wordIds
          .map((id) => v.words.find((w) => w.id === id))
          .filter((w): w is WordItem => Boolean(w)),
      }))
    );
  }, [allVerses]);

  const totalStructureCount = allLinkEntries.length + allGroupEntries.length;

  return (
    <aside
      aria-label="Word Inspector and Study Deck"
      className="flex h-full flex-col border-l border-[#dde4e8] bg-[#ffffff] dark:border-[#1f2c34] dark:bg-[#10181d]"
    >
      {/* Inspector Tab Switcher */}
      <div className="flex items-center border-b border-[#dde4e8] px-3 pt-2 dark:border-[#1f2c34]">
        {(
          [
            { id: 'word', label: 'Word & Sarf', icon: Scissors },
            { id: 'links', label: `Structure (${totalStructureCount})`, icon: GitBranch },
            { id: 'nahw', label: 'Quick Nahw', icon: BookOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                  : 'text-[#627684] hover:text-[#11191f] dark:text-[#7e95a3] dark:hover:text-[#dce6ec]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {active && (
                <span className="absolute right-1.5 bottom-0 left-1.5 h-[2px] bg-[#0f766e] dark:bg-[#2dd4bf]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'word' && (
          <>
            {selectedWord && selectedVerse ? (
              <div className="space-y-5">
                {/* Selected Word Header */}
                <div className="rounded-xl border border-[#dde4e8] bg-[#f8fafb] p-4 dark:border-[#213039] dark:bg-[#0d1419]">
                  <div className="mb-2 flex items-center justify-between text-xs text-[#607482] dark:text-[#7d94a2]">
                    <span className="font-mono-tabular">
                      {selectedVerse.verseKey} · Word {selectedWord.position}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!selectedWord.audioUrl}
                        onClick={() => onPlayAudio(`word-${selectedWord.id}`, selectedWord.audioUrl)}
                        className={`rounded-md p-1 transition-colors hover:bg-[#e7eff3] disabled:opacity-35 dark:hover:bg-[#19262e] cursor-pointer ${
                          playingAudioId === `word-${selectedWord.id}`
                            ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                            : ''
                        }`}
                        title="Play word audio (A)"
                        aria-label="Play word audio"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartLinkFromSelected(selectedVerse.id, selectedWord.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#cfd9df] px-2 py-0.5 text-[11px] font-medium text-[#1e2d37] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#2a3b45] dark:text-[#cddbe4] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
                      >
                        <Link2 className="h-3 w-3" />
                        <span>Connect</span>
                      </button>
                    </div>
                  </div>

                  <div dir="rtl" className="font-quran text-center text-4xl text-[#11191f] dark:text-[#f2f6f9]">
                    {selectedWord.text}
                  </div>

                  {(selectedWord.transliteration || selectedWord.fetchedTranslation) && (
                    <div className="mt-2 text-center text-xs text-[#546875] dark:text-[#8ea3b0]">
                      {selectedWord.transliteration && (
                        <span className="italic">{selectedWord.transliteration}</span>
                      )}
                      {selectedWord.transliteration && selectedWord.fetchedTranslation && (
                        <span aria-hidden="true"> · </span>
                      )}
                      {selectedWord.fetchedTranslation && (
                        <span>{selectedWord.customTranslation || selectedWord.fetchedTranslation}</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Part of Speech Selector */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#1e2d37] dark:text-[#d5e1e8]">
                      Part of Speech <span className="font-arabic-ui font-normal opacity-75">· نوع الكلمة</span>
                    </h3>
                    <span className="font-mono-tabular text-[10px] text-[#6d818e]">Multi-select · Keys 1–3</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {POS_OPTIONS.map((opt, idx) => {
                      const active = getWordPosList(selectedWord).includes(opt.id);
                      const activeStyles =
                        opt.id === 'ism'
                          ? 'border-emerald-600/60 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/55 dark:text-emerald-300'
                          : opt.id === 'fil'
                            ? 'border-amber-600/60 bg-amber-500/10 text-amber-800 dark:border-amber-400/55 dark:text-amber-300'
                            : 'border-sky-600/60 bg-sky-500/10 text-sky-800 dark:border-sky-400/55 dark:text-sky-300';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onTogglePos(selectedVerse.id, selectedWord.id, opt.id)}
                          className={`flex flex-col items-center rounded-lg border px-2 py-2 transition-colors cursor-pointer ${
                            active
                              ? activeStyles
                              : 'border-[#d6dfe4] bg-[#f8fafb] text-[#4c606d] hover:border-[#b8c6cf] dark:border-[#23323b] dark:bg-[#0e151a] dark:text-[#96aab7] dark:hover:border-[#344854]'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            {active && <Check className="h-3 w-3" aria-hidden="true" />}
                            <span className="font-arabic-ui text-base font-semibold">{opt.arabic}</span>
                          </div>
                          <span className="text-[10px] opacity-80">
                            {idx + 1} · {opt.english.split(' · ')[1]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Grammatical Case / I'rab */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#1e2d37] dark:text-[#d5e1e8]">
                      Grammatical State <span className="font-arabic-ui font-normal opacity-75">· الإعراب</span>
                    </h3>
                    {selectedWord.irab && (
                      <button
                        type="button"
                        onClick={() => onSetIrab(selectedVerse.id, selectedWord.id, null)}
                        className="text-[11px] text-[#647886] hover:text-rose-500 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {IRAB_OPTIONS.map((irab) => {
                      const active = selectedWord.irab === irab.id;
                      return (
                        <button
                          key={irab.id}
                          type="button"
                          onClick={() =>
                            onSetIrab(selectedVerse.id, selectedWord.id, active ? null : irab.id)
                          }
                          title={irab.summary}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-teal-600/60 bg-teal-500/10 text-[#0f766e] dark:border-teal-400/55 dark:text-[#2dd4bf]'
                              : 'border-[#d6dfe4] bg-[#f8fafb] text-[#3a4d59] hover:border-[#b8c6cf] dark:border-[#23323b] dark:bg-[#0e151a] dark:text-[#9eb1be] dark:hover:border-[#344854]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-medium">{irab.english.split(' ')[0]}</div>
                            <div className="text-[10px] opacity-70">{irab.defaultSign}</div>
                          </div>
                          <span className="font-arabic-ui text-sm font-semibold">{irab.arabic}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Root & Sarf Morphology Card */}
                <div className="border-t border-[#e3eaee] pt-4 dark:border-[#1e2b33]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#1e2d37] dark:text-[#d5e1e8]">
                      Root &amp; Sarf <span className="font-arabic-ui font-normal opacity-75">· جذر و باب</span>
                    </h3>
                    {builtinSarf && !selectedWord.sarf && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#0f766e] dark:text-[#2dd4bf]">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        Lexicon matched
                      </span>
                    )}
                  </div>

                  <div className="space-y-2.5 rounded-xl border border-[#dde4e8] bg-[#f8fafb] p-3 dark:border-[#213039] dark:bg-[#0d1419]">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="sarf-root-input"
                          className="mb-1 block text-[10px] font-medium text-[#5e7280] dark:text-[#7e95a3]"
                        >
                          Root Letters · الجذر
                        </label>
                        <input
                          id="sarf-root-input"
                          type="text"
                          dir="rtl"
                          value={activeSarf.root || ''}
                          onChange={(e) => updateSarfField({ root: e.target.value })}
                          placeholder="ج ع ل"
                          className="font-arabic-ui w-full rounded-md border border-[#d6dfe4] bg-[#ffffff] px-2.5 py-1.5 text-right text-sm font-semibold text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#11191f] dark:text-[#eef3f6]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="sarf-pattern-input"
                          className="mb-1 block text-[10px] font-medium text-[#5e7280] dark:text-[#7e95a3]"
                        >
                          Pattern · الوزن
                        </label>
                        <input
                          id="sarf-pattern-input"
                          type="text"
                          dir="rtl"
                          value={activeSarf.pattern || ''}
                          onChange={(e) => updateSarfField({ pattern: e.target.value })}
                          placeholder="فَاعِل / اسْتُفْعِلَ"
                          className="font-arabic-ui w-full rounded-md border border-[#d6dfe4] bg-[#ffffff] px-2.5 py-1.5 text-right text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#11191f] dark:text-[#eef3f6]"
                        />
                      </div>
                    </div>

                    {/* Verb Form (Bab) */}
                    <div>
                      <label
                        htmlFor="sarf-form-select"
                        className="mb-1 block text-[10px] font-medium text-[#5e7280] dark:text-[#7e95a3]"
                      >
                        Verb Form · الباب
                      </label>
                      <select
                        id="sarf-form-select"
                        value={activeSarf.form || ''}
                        onChange={(e) => updateSarfField({ form: e.target.value || undefined })}
                        className="w-full rounded-md border border-[#d6dfe4] bg-[#ffffff] px-2 py-1.5 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#11191f] dark:text-[#e6edf2]"
                      >
                        <option value="">Not specified</option>
                        {VERB_FORMS.map((f) => (
                          <option key={f.id} value={`${f.label} · ${f.arabic}`}>
                            {f.label} ({f.arabic}) — {f.nuance}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Morphology Type */}
                    <div>
                      <label
                        htmlFor="sarf-type-select"
                        className="mb-1 block text-[10px] font-medium text-[#5e7280] dark:text-[#7e95a3]"
                      >
                        Derivation · الصيغة
                      </label>
                      <select
                        id="sarf-type-select"
                        value={activeSarf.morphologyType || ''}
                        onChange={(e) => updateSarfField({ morphologyType: e.target.value || undefined })}
                        className="w-full rounded-md border border-[#d6dfe4] bg-[#ffffff] px-2 py-1.5 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#11191f] dark:text-[#e6edf2]"
                      >
                        <option value="">Not specified</option>
                        {MORPHOLOGY_TYPES.map((mt) => (
                          <option key={mt} value={mt}>
                            {mt}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Implied Pronoun (ضمير مستتر) */}
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[10px] font-medium text-[#5e7280] dark:text-[#7e95a3]">
                          Implied Pronoun · ضمير مستتر
                        </span>
                        {activeSarf.impliedPronoun && (
                          <button
                            type="button"
                            onClick={() => updateSarfField({ impliedPronoun: undefined })}
                            className="text-[10px] text-[#647886] hover:text-rose-500 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {IMPLIED_PRONOUNS.map((pr) => {
                          const active = activeSarf.impliedPronoun === pr;
                          return (
                            <button
                              key={pr}
                              type="button"
                              onClick={() =>
                                updateSarfField({ impliedPronoun: active ? undefined : pr })
                              }
                              className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                                active
                                  ? 'border-teal-600/60 bg-teal-500/12 font-semibold text-[#0f766e] dark:border-teal-400/55 dark:text-[#2dd4bf]'
                                  : 'border-[#d6dfe4] bg-[#ffffff] text-[#4e626f] hover:border-[#b8c6cf] dark:border-[#253640] dark:bg-[#11191f] dark:text-[#8ea3b0]'
                              }`}
                            >
                              {pr}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Root Occurrences Across Canvas */}
                    {matchingRootWords.length > 0 && (
                      <div className="border-t border-[#e1e8ec] pt-2.5 dark:border-[#1f2c34]">
                        <div className="mb-1.5 text-[10px] font-medium text-[#5e7280] dark:text-[#7e95a3]">
                          Same root ({activeSarf.root}) in this canvas ({matchingRootWords.length}):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {matchingRootWords.map(({ verse, word }) => (
                            <button
                              key={word.id}
                              type="button"
                              onClick={() => onSelectWord(verse.id, word.id)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6dfe4] bg-[#ffffff] px-2 py-0.5 text-xs transition-colors hover:border-teal-500 dark:border-[#253640] dark:bg-[#11191f] dark:hover:border-teal-400 cursor-pointer"
                            >
                              <span className="font-mono-tabular text-[10px] text-[#647886]">
                                {verse.verseKey}
                              </span>
                              <span dir="rtl" className="font-quran text-base text-[#11191f] dark:text-[#eef3f6]">
                                {word.text}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Interactive Morpheme Splitter */}
                <div className="border-t border-[#e3eaee] pt-4 dark:border-[#1e2b33]">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#1e2d37] dark:text-[#d5e1e8]">
                      Morpheme Splitter <span className="font-arabic-ui font-normal opacity-75">· تقسيم الكلمة</span>
                    </h3>
                    {selectedWord.morphemes && selectedWord.morphemes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onUpdateMorphemes(selectedVerse.id, selectedWord.id, undefined)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#647886] hover:text-rose-500 cursor-pointer"
                      >
                        <Undo2 className="h-3 w-3" />
                        Merge back
                      </button>
                    )}
                  </div>
                  <p className="mb-2.5 text-[11px] leading-relaxed text-[#607482] dark:text-[#7e95a3]">
                    Tap between letters to separate prefixes (و، ف، ب، ل) or attached pronouns (هم، نا، ك) without breaking diacritics.
                  </p>

                  {/* Interactive RTL Letter Cluster Divider */}
                  <div
                    dir="rtl"
                    className="mb-3 flex flex-wrap items-center justify-center gap-y-2 rounded-lg border border-[#d6dfe4] bg-[#f8fafb] px-3 py-3 dark:border-[#23323b] dark:bg-[#0c1317]"
                  >
                    {clusters.map((cluster, idx) => (
                      <div key={idx} className="inline-flex items-center">
                        <span className="font-quran px-1 text-2xl text-[#11191f] dark:text-[#eef3f6]">
                          {cluster}
                        </span>
                        {idx < clusters.length - 1 && (
                          <button
                            type="button"
                            onClick={() => toggleCutAt(idx + 1)}
                            title={activeCutIndices.has(idx + 1) ? 'Remove split here' : 'Split word here'}
                            aria-label={`Toggle split after letter ${idx + 1}`}
                            className={`mx-0.5 flex h-7 w-4 items-center justify-center rounded transition-colors cursor-pointer ${
                              activeCutIndices.has(idx + 1)
                                ? 'bg-teal-500/20 text-[#0f766e] dark:text-[#2dd4bf]'
                                : 'text-[#9cb0bc] hover:bg-[#e5eef2] hover:text-[#1e2d37] dark:text-[#445966] dark:hover:bg-[#1a272f] dark:hover:text-[#dce6ec]'
                            }`}
                          >
                            <span className="font-mono text-xs font-bold">
                              {activeCutIndices.has(idx + 1) ? '|' : '·'}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Quick Clitic Suggestions */}
                  {cliticSuggestions.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {cliticSuggestions.map((sug, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applySuggestedSplit(sug.slices)}
                          className="rounded-md border border-[#d6dfe4] bg-[#f4f7f9] px-2 py-1 text-[11px] font-medium text-[#2c3f4c] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#24343e] dark:bg-[#131d23] dark:text-[#b7c8d3] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
                        >
                          {sug.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Per-Morpheme Editors when split */}
                  {selectedWord.morphemes && selectedWord.morphemes.length > 1 && (
                    <div className="space-y-2">
                      {selectedWord.morphemes.map((m, idx) => (
                        <div
                          key={m.id}
                          className="rounded-lg border border-[#d6dfe4] bg-[#f8fafb] p-2.5 dark:border-[#23323b] dark:bg-[#0e151a]"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-[10px] text-[#6a7e8b]">
                              Part {idx + 1}
                            </span>
                            <span dir="rtl" className="font-quran text-xl text-[#11191f] dark:text-[#eef3f6]">
                              {m.text}
                            </span>
                            <div className="flex items-center gap-1">
                              {POS_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    updateSingleMorpheme(m.id, {
                                      pos: m.pos === opt.id ? null : opt.id,
                                    })
                                  }
                                  className={`font-arabic-ui rounded px-1.5 py-0.5 text-xs transition-colors cursor-pointer ${
                                    m.pos === opt.id
                                      ? 'bg-[#0f766e] text-white dark:bg-[#14b8a6] dark:text-[#081214]'
                                      : 'bg-[#e9f0f3] text-[#4e626f] dark:bg-[#19252d] dark:text-[#8ea3b0]'
                                  }`}
                                >
                                  {opt.arabic}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={m.roleArabic || ''}
                            onChange={(e) => updateSingleMorpheme(m.id, { roleArabic: e.target.value })}
                            placeholder="Morpheme role (e.g. حرف عطف / ضمير متصل)"
                            className="w-full rounded-md border border-[#d6dfe4] bg-[#ffffff] px-2 py-1 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#11191f] dark:text-[#e6edf2]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Personal Study Notes */}
                <div className="border-t border-[#e3eaee] pt-4 dark:border-[#1e2b33]">
                  <label
                    htmlFor="word-study-notes"
                    className="mb-1.5 block text-xs font-semibold text-[#1e2d37] dark:text-[#d5e1e8]"
                  >
                    Tarkeeb &amp; Balaghah Notes
                  </label>
                  <textarea
                    id="word-study-notes"
                    rows={3}
                    value={selectedWord.notes}
                    onChange={(e) => onUpdateNotes(selectedVerse.id, selectedWord.id, e.target.value)}
                    placeholder="Record teacher insights, rhetorical nuances, or cross-references..."
                    className="w-full resize-none rounded-lg border border-[#d6dfe4] bg-[#f8fafb] p-2.5 text-xs leading-relaxed text-[#11191f] outline-none focus:border-teal-500 dark:border-[#23323b] dark:bg-[#0d1419] dark:text-[#e6edf2]"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <p className="text-sm font-medium text-[#2c3f4c] dark:text-[#c7d6e0]">
                  Select any Arabic word card
                </p>
                <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-[#647886] dark:text-[#7e95a3]">
                  Inspect root &amp; Sarf morphology, grammatical case (I&apos;rab), split compound words, or use keys 1–3 and arrows for speed tagging.
                </p>
              </div>
            )}
          </>
        )}

        {activeTab === 'links' && (
          <div className="space-y-5">
            {/* Nested Phrase Brackets Section */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#11191f] dark:text-[#eef3f6]">
                  Nested Clause Brackets ({allGroupEntries.length})
                </h3>
                <span className="font-arabic-ui text-xs text-[#0f766e] dark:text-[#2dd4bf]">
                  المركبات والجمل
                </span>
              </div>

              {allGroupEntries.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#cfd9df] p-4 text-center text-[11px] text-[#6a7e8b] dark:border-[#253640] dark:text-[#7c92a0]">
                  Click the Bracket icon in any verse header to select 2+ words and group them into a phrase or clause.
                </p>
              ) : (
                <div className="space-y-2">
                  {allGroupEntries.map(({ verse, group, memberWords }) => (
                    <div
                      key={group.id}
                      onMouseEnter={() => onHoverGroup(group.id)}
                      onMouseLeave={() => onHoverGroup(null)}
                      className="rounded-xl border border-[#d6dfe4] bg-[#f8fafb] p-3 transition-colors hover:border-teal-500/60 dark:border-[#22313a] dark:bg-[#0e151a] dark:hover:border-teal-400/50"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[11px] text-[#607482] dark:text-[#7e95a3]">
                          {verse.verseKey} · Level {group.level + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditGroup(verse.id, group)}
                            title="Edit bracket"
                            aria-label="Edit bracket"
                            className="rounded p-1 text-[#607482] hover:bg-[#e5eef2] hover:text-[#11191f] dark:hover:bg-[#1a272f] dark:hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGroup(verse.id, group.id)}
                            title="Delete bracket"
                            aria-label="Delete bracket"
                            className="rounded p-1 text-[#607482] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div dir="rtl" className="font-quran mb-1 text-right text-lg text-[#11191f] dark:text-[#eef3f6]">
                        {memberWords.map((w) => w.text).join(' ')}
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#4a5e6b] dark:text-[#96aab7]">{group.labelEnglish}</span>
                        <span className="font-arabic-ui text-sm font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                          {group.labelArabic}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Syntax Arrows Section */}
            <div className="border-t border-[#e3eaee] pt-4 dark:border-[#1e2b33]">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#11191f] dark:text-[#eef3f6]">
                  Syntax Arrows ({allLinkEntries.length})
                </h3>
                <span className="font-arabic-ui text-xs text-[#0f766e] dark:text-[#2dd4bf]">
                  الروابط النحوية
                </span>
              </div>

              {allLinkEntries.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#cfd9df] p-4 text-center text-[11px] text-[#6a7e8b] dark:border-[#253640] dark:text-[#7c92a0]">
                  Click the link icon above any word card, then click a second word to connect them.
                </p>
              ) : (
                <div className="space-y-2">
                  {allLinkEntries.map(({ verse, link, fromWord, toWord }) => (
                    <div
                      key={link.id}
                      onMouseEnter={() => onHoverLink(link.id)}
                      onMouseLeave={() => onHoverLink(null)}
                      className="rounded-xl border border-[#d6dfe4] bg-[#f8fafb] p-3 transition-colors hover:border-teal-500/60 dark:border-[#22313a] dark:bg-[#0e151a] dark:hover:border-teal-400/50"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[11px] font-medium text-[#607482] dark:text-[#7e95a3]">
                          {verse.verseKey}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditLink(verse.id, link)}
                            title="Edit relationship"
                            aria-label="Edit relationship"
                            className="rounded p-1 text-[#607482] hover:bg-[#e5eef2] hover:text-[#11191f] dark:hover:bg-[#1a272f] dark:hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onFlipLink(verse.id, link.id)}
                            title="Flip arrow direction"
                            aria-label="Flip arrow direction"
                            className="rounded p-1 text-[#607482] hover:bg-[#e5eef2] hover:text-[#11191f] dark:hover:bg-[#1a272f] dark:hover:text-white cursor-pointer"
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLink(verse.id, link.id)}
                            title="Delete arrow"
                            aria-label="Delete arrow"
                            className="rounded p-1 text-[#607482] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div dir="rtl" className="mb-1.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => fromWord && onSelectWord(verse.id, fromWord.id)}
                          className="font-quran text-xl text-[#11191f] hover:text-[#0f766e] dark:text-[#eef3f6] dark:hover:text-[#2dd4bf] cursor-pointer"
                        >
                          {fromWord?.text || '—'}
                        </button>
                        <span className="text-xs text-[#7c8f9c]">←</span>
                        <button
                          type="button"
                          onClick={() => toWord && onSelectWord(verse.id, toWord.id)}
                          className="font-quran text-xl text-[#11191f] hover:text-[#0f766e] dark:text-[#eef3f6] dark:hover:text-[#2dd4bf] cursor-pointer"
                        >
                          {toWord?.text || '—'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#4a5e6b] dark:text-[#96aab7]">{link.labelEnglish}</span>
                        <span className="font-arabic-ui text-sm font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                          {link.labelArabic}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'nahw' && (
          <div className="space-y-5">
            {NAHW_GUIDE_SECTIONS.map((section) => (
              <div
                key={section.id}
                className="space-y-2 border-b border-[#e3eaee] pb-4 last:border-b-0 dark:border-[#1e2b33]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#11191f] dark:text-[#eef3f6]">
                    {section.titleEnglish}
                  </h3>
                  <span className="font-arabic-ui text-sm font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                    {section.titleArabic}
                  </span>
                </div>
                <div className="space-y-2">
                  {section.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#e3eaee] bg-[#f8fafb] p-2.5 dark:border-[#1e2b33] dark:bg-[#0d1419]"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#1e2d37] dark:text-[#dce6ec]">
                          {item.english}
                        </span>
                        <span className="font-arabic-ui text-xs text-[#0f766e] dark:text-[#2dd4bf]">
                          {item.arabic}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#5c707d] dark:text-[#889eab]">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
