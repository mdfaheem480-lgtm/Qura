import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Eye, RotateCcw, X } from 'lucide-react';
import { STARTER_CANVASES } from './data/starterCanvases';
import { getSurahMeta } from './data/surahs';
import { audioController, fetchSingleVerse, fetchSurahVerses } from './services/quranApi';
import { downloadVersePng, downloadVerseSvg } from './utils/exportVerseImage';
import {
  AnalysisTag,
  AppView,
  CanvasPreferences,
  IrabCase,
  Morpheme,
  PartOfSpeech,
  PhraseGroup,
  RelationTone,
  SarfInfo,
  SurahMeta,
  SyntaxLink,
  TarkeebCanvas,
  VerseBlockData,
  getWordPosList,
  togglePosInList,
} from './types/tarkeeb';
import {
  CorpusVerseAnalysis,
  CorpusWordAnalysis,
  applyCorpusToVerseBlock,
  applyCorpusWordToWordItem,
} from './services/corpusMorphology';
import {
  SyntaxTreeGraph,
  convertSyntaxTreesToCanvasAnnotations,
} from './services/corpusSyntaxTree';
import { TopBar } from './components/TopBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { VerseBlock } from './components/VerseBlock';
import { InspectorDeck, InspectorTab } from './components/InspectorDeck';
import { RelationPickerModal } from './components/RelationPickerModal';
import { GroupPickerModal } from './components/GroupPickerModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { NewCanvasModal } from './components/NewCanvasModal';
import { RealAnalysisModal, RealAnalysisTab } from './components/RealAnalysisModal';
import { CanvasesView } from './components/CanvasesView';
import { GrammarGuideView } from './components/GrammarGuideView';

const STORAGE_KEY = 'tarkeeb_canvas_library_v1';
const ACTIVE_ID_KEY = 'tarkeeb_canvas_active_id_v1';
const THEME_KEY = 'tarkeeb_canvas_theme_v1';

function loadInitialCanvases(): TarkeebCanvas[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TarkeebCanvas[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to bundled starters
  }
  return STARTER_CANVASES;
}

type RenderGroup =
  | { type: 'expanded'; verse: VerseBlockData }
  | { type: 'collapsed-group'; verses: VerseBlockData[] };

export default function App() {
  const [canvases, setCanvases] = useState<TarkeebCanvas[]>(loadInitialCanvases);
  const [activeCanvasId, setActiveCanvasId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_ID_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return STARTER_CANVASES[0].id;
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // ignore
    }
    return true;
  });

  const [activeView, setActiveView] = useState<AppView>('workspace');
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('word');

  useEffect(() => {
    let wasDesktop = window.innerWidth >= 1024;
    const onResize = () => {
      const isDesktop = window.innerWidth >= 1024;
      if (wasDesktop && !isDesktop) {
        setInspectorOpen(false);
      }
      wasDesktop = isDesktop;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [selectedWordRef, setSelectedWordRef] = useState<{ verseId: string; wordId: string } | null>(
    null
  );

  // Syntax Arrow Linking state
  const [linkingFrom, setLinkingFrom] = useState<{ verseId: string; wordId: string } | null>(null);
  const [pendingLinkPair, setPendingLinkPair] = useState<{
    verseId: string;
    fromWordId: string;
    toWordId: string;
    editingLink?: SyntaxLink;
  } | null>(null);

  // Nested Phrase & Clause Bracket state
  const [groupingDraft, setGroupingDraft] = useState<{ verseId: string; wordIds: string[] } | null>(
    null
  );
  const [pendingGroupModal, setPendingGroupModal] = useState<{
    verseId: string;
    wordIds: string[];
    editingGroup?: PhraseGroup;
  } | null>(null);

  // Practice / Self-Test Mode state
  const [practiceMode, setPracticeMode] = useState(false);
  const [revealedWordIds, setRevealedWordIds] = useState<Set<string>>(new Set());
  const [practiceGuesses, setPracticeGuesses] = useState<Record<string, PartOfSpeech[]>>({});

  // Spotlights, Audio, Modals & Toast
  const [spotlightLinkId, setSpotlightLinkId] = useState<string | null>(null);
  const [spotlightGroupId, setSpotlightGroupId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [loaderModalMode, setLoaderModalMode] = useState<'new-canvas' | 'append-verses' | null>(
    null
  );
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [realAnalysisModal, setRealAnalysisModal] = useState<{
    verseId: string;
    initialTab: RealAnalysisTab;
  } | null>(null);
  const [isJumping, setIsJumping] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const undoStackRef = useRef<TarkeebCanvas[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const toastTimerRef = useRef<number | null>(null);

  const activeCanvas = useMemo(
    () => canvases.find((c) => c.id === activeCanvasId) || canvases[0],
    [canvases, activeCanvasId]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  // Sync theme with <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Persist canvases to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(canvases));
      localStorage.setItem(ACTIVE_ID_KEY, activeCanvas.id);
    } catch {
      // ignore storage quota errors
    }
  }, [canvases, activeCanvas.id]);

  // Subscribe to single-channel audio controller
  useEffect(() => {
    return audioController.subscribe(setPlayingAudioId);
  }, []);

  // Mutate active canvas with undo history snapshot
  const mutateActiveCanvas = useCallback(
    (updater: (canvas: TarkeebCanvas) => TarkeebCanvas, recordUndo = true) => {
      setCanvases((prev) => {
        const current = prev.find((c) => c.id === activeCanvas.id) || prev[0];
        if (recordUndo) {
          undoStackRef.current = [...undoStackRef.current.slice(-24), current];
          setUndoCount(undoStackRef.current.length);
        }
        const updated = {
          ...updater(current),
          updatedAt: new Date().toISOString(),
        };
        return prev.map((c) => (c.id === current.id ? updated : c));
      });
    },
    [activeCanvas.id]
  );

  const handleUndo = useCallback(() => {
    const previous = undoStackRef.current.pop();
    setUndoCount(undoStackRef.current.length);
    if (!previous) return;
    setCanvases((prev) => prev.map((c) => (c.id === previous.id ? previous : c)));
    showToast('Reverted last change');
  }, [showToast]);

  // Word Mutations
  const updateWord = useCallback(
    (
      verseId: string,
      wordId: string,
      updater: (word: VerseBlockData['words'][number]) => VerseBlockData['words'][number]
    ) => {
      mutateActiveCanvas((canvas) => ({
        ...canvas,
        verses: canvas.verses.map((v) =>
          v.id === verseId
            ? { ...v, words: v.words.map((w) => (w.id === wordId ? updater(w) : w)) }
            : v
        ),
      }));
    },
    [mutateActiveCanvas]
  );

  const handleToggleWordPos = useCallback(
    (verseId: string, wordId: string, pos: PartOfSpeech) => {
      updateWord(verseId, wordId, (w) => {
        const nextList = togglePosInList(getWordPosList(w), pos);
        return { ...w, pos: nextList[0] ?? null, posList: nextList };
      });
    },
    [updateWord]
  );

  const handleSetWordIrab = (verseId: string, wordId: string, irab: IrabCase | null) => {
    updateWord(verseId, wordId, (w) => ({ ...w, irab }));
  };

  const handleAddWordTag = (verseId: string, wordId: string, tag: AnalysisTag) => {
    updateWord(verseId, wordId, (w) => ({ ...w, tags: [...w.tags, tag] }));
  };

  const handleRemoveWordTag = (verseId: string, wordId: string, tagId: string) => {
    updateWord(verseId, wordId, (w) => ({ ...w, tags: w.tags.filter((t) => t.id !== tagId) }));
  };

  const handleToggleWordTranslation = useCallback(
    (verseId: string, wordId: string) => {
      updateWord(verseId, wordId, (w) => {
        const current = w.showTranslation ?? activeCanvas.preferences.showTranslations;
        return { ...w, showTranslation: !current };
      });
    },
    [updateWord, activeCanvas.preferences.showTranslations]
  );

  const handleUpdateWordCustomTranslation = (verseId: string, wordId: string, value: string) => {
    updateWord(verseId, wordId, (w) => ({
      ...w,
      customTranslation: value || undefined,
      showTranslation: true,
    }));
  };

  const handleUpdateWordNotes = (verseId: string, wordId: string, notes: string) => {
    updateWord(verseId, wordId, (w) => ({ ...w, notes }));
  };

  const handleUpdateWordMorphemes = (
    verseId: string,
    wordId: string,
    morphemes: Morpheme[] | undefined
  ) => {
    updateWord(verseId, wordId, (w) => ({ ...w, morphemes }));
  };

  const handleUpdateWordSarf = (verseId: string, wordId: string, sarf: SarfInfo | undefined) => {
    updateWord(verseId, wordId, (w) => ({ ...w, sarf }));
  };

  const handleResetWord = (verseId: string, wordId: string) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: canvas.verses.map((v) =>
        v.id === verseId
          ? {
              ...v,
              words: v.words.map((w) =>
                w.id === wordId
                  ? {
                      ...w,
                      pos: null,
                      posList: [],
                      irab: null,
                      tags: [],
                      notes: '',
                      morphemes: undefined,
                      sarf: undefined,
                      customTranslation: undefined,
                    }
                  : w
              ),
              links: v.links.filter((l) => l.fromWordId !== wordId && l.toWordId !== wordId),
            }
          : v
      ),
    }));
    showToast('Cleared word annotations');
  };

  const handlePlayAudio = useCallback(
    async (id: string, url?: string) => {
      const ok = await audioController.play(id, url);
      if (!ok) {
        showToast('Audio could not be played for this item');
      }
    },
    [showToast]
  );

  // Syntax Arrow Linking
  const handleWordLinkClick = useCallback(
    (verseId: string, wordId: string) => {
      setGroupingDraft(null);
      if (!linkingFrom) {
        setLinkingFrom({ verseId, wordId });
        showToast('Select a second word in the same verse to draw a syntax arrow');
        return;
      }

      if (linkingFrom.verseId === verseId && linkingFrom.wordId === wordId) {
        setLinkingFrom(null);
        return;
      }

      if (linkingFrom.verseId !== verseId) {
        setLinkingFrom({ verseId, wordId });
        showToast('Switched arrow source to this verse — pick a target word');
        return;
      }

      setPendingLinkPair({
        verseId,
        fromWordId: linkingFrom.wordId,
        toWordId: wordId,
      });
      setLinkingFrom(null);
    },
    [linkingFrom, showToast]
  );

  // Selected verse & word lookup
  const selectedVerse = useMemo(() => {
    if (!selectedWordRef) return null;
    return activeCanvas.verses.find((v) => v.id === selectedWordRef.verseId) || null;
  }, [activeCanvas.verses, selectedWordRef]);

  const selectedWord = useMemo(() => {
    if (!selectedVerse || !selectedWordRef) return null;
    return selectedVerse.words.find((w) => w.id === selectedWordRef.wordId) || null;
  }, [selectedVerse, selectedWordRef]);

  // Flat list of visible words across expanded verses for RTL keyboard navigation
  const flatExpandedWords = useMemo(() => {
    const items: { verseId: string; word: VerseBlockData['words'][number] }[] = [];
    for (const v of activeCanvas.verses) {
      if (v.collapsed) continue;
      for (const w of v.words) {
        items.push({ verseId: v.id, word: w });
      }
    }
    return items;
  }, [activeCanvas.verses]);

  // Global Keyboard Shortcuts + Speed Tagging (1/2/3, Left/Right RTL arrows, T, A, L, S, ?, Esc, Ctrl+Z)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (realAnalysisModal) setRealAnalysisModal(null);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (pendingGroupModal) setPendingGroupModal(null);
        else if (pendingLinkPair) setPendingLinkPair(null);
        else if (loaderModalMode) setLoaderModalMode(null);
        else if (groupingDraft) setGroupingDraft(null);
        else if (linkingFrom) setLinkingFrom(null);
        return;
      }

      if (isInput) return;

      // Undo
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (undoStackRef.current.length > 0) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      // Open shortcuts sheet with "?"
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      // Skip speed-tagging shortcuts when any modal is open or not on workspace
      if (
        activeView !== 'workspace' ||
        realAnalysisModal ||
        pendingLinkPair ||
        pendingGroupModal ||
        loaderModalMode ||
        shortcutsOpen
      ) {
        return;
      }

      // RTL Word Navigation: ArrowLeft moves to NEXT Arabic word, ArrowRight moves to PREVIOUS Arabic word
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (flatExpandedWords.length === 0) return;
        e.preventDefault();
        const curIdx = selectedWordRef
          ? flatExpandedWords.findIndex(
              (item) =>
                item.verseId === selectedWordRef.verseId && item.word.id === selectedWordRef.wordId
            )
          : -1;
        let nextIdx = 0;
        if (curIdx === -1) {
          nextIdx = 0;
        } else if (e.key === 'ArrowLeft') {
          nextIdx = Math.min(flatExpandedWords.length - 1, curIdx + 1);
        } else {
          nextIdx = Math.max(0, curIdx - 1);
        }
        const nextItem = flatExpandedWords[nextIdx];
        if (nextItem) {
          setSelectedWordRef({ verseId: nextItem.verseId, wordId: nextItem.word.id });
          setInspectorTab('word');
        }
        return;
      }

      if (!selectedWordRef || !selectedWord) return;
      const lower = e.key.toLowerCase();

      // Speed POS tagging (multi-select): 1 = فعل, 2 = اسم, 3 = حرف
      if (lower === '1' || lower === '2' || lower === '3') {
        e.preventDefault();
        const pos: PartOfSpeech = lower === '1' ? 'fil' : lower === '2' ? 'ism' : 'harf';
        if (practiceMode && !revealedWordIds.has(selectedWord.id)) {
          setPracticeGuesses((prev) => ({
            ...prev,
            [selectedWord.id]: togglePosInList(prev[selectedWord.id] || [], pos),
          }));
        } else {
          handleToggleWordPos(selectedWordRef.verseId, selectedWord.id, pos);
        }
        return;
      }

      if (lower === 't' && !practiceMode) {
        e.preventDefault();
        handleToggleWordTranslation(selectedWordRef.verseId, selectedWord.id);
        return;
      }

      if (lower === 'a') {
        e.preventDefault();
        handlePlayAudio(`word-${selectedWord.id}`, selectedWord.audioUrl);
        return;
      }

      if (lower === 'l' && !practiceMode) {
        e.preventDefault();
        handleWordLinkClick(selectedWordRef.verseId, selectedWord.id);
        return;
      }

      if (lower === 's') {
        e.preventDefault();
        setInspectorOpen(true);
        setInspectorTab('word');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeView,
    flatExpandedWords,
    groupingDraft,
    handlePlayAudio,
    handleToggleWordPos,
    handleToggleWordTranslation,
    handleUndo,
    handleWordLinkClick,
    linkingFrom,
    loaderModalMode,
    pendingGroupModal,
    pendingLinkPair,
    practiceMode,
    realAnalysisModal,
    revealedWordIds,
    selectedWord,
    selectedWordRef,
    shortcutsOpen,
  ]);

  const totalLinksCount = useMemo(
    () => activeCanvas.verses.reduce((sum, v) => sum + v.links.length, 0),
    [activeCanvas.verses]
  );

  const totalGroupsCount = useMemo(
    () => activeCanvas.verses.reduce((sum, v) => sum + (v.groups?.length || 0), 0),
    [activeCanvas.verses]
  );

  const totalVisibleWordsCount = flatExpandedWords.length;

  // Group consecutive collapsed verses
  const groupedVerses = useMemo<RenderGroup[]>(() => {
    const groups: RenderGroup[] = [];
    for (const verse of activeCanvas.verses) {
      if (verse.collapsed) {
        const prev = groups[groups.length - 1];
        if (prev && prev.type === 'collapsed-group') {
          prev.verses.push(verse);
        } else {
          groups.push({ type: 'collapsed-group', verses: [verse] });
        }
      } else {
        groups.push({ type: 'expanded', verse });
      }
    }
    return groups;
  }, [activeCanvas.verses]);

  // Confirm Syntax Link
  const handleConfirmLink = (payload: {
    fromWordId: string;
    toWordId: string;
    labelArabic: string;
    labelEnglish: string;
    tone: RelationTone;
  }) => {
    if (!pendingLinkPair) return;
    const { verseId, editingLink } = pendingLinkPair;

    mutateActiveCanvas((canvas) => ({
      ...canvas,
      preferences: { ...canvas.preferences, showArrows: true },
      verses: canvas.verses.map((v) => {
        if (v.id !== verseId) return v;
        if (editingLink) {
          return {
            ...v,
            links: v.links.map((l) => (l.id === editingLink.id ? { ...l, ...payload } : l)),
          };
        }
        return {
          ...v,
          links: [
            ...v.links,
            {
              id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              ...payload,
            },
          ],
        };
      }),
    }));
    setPendingLinkPair(null);
    showToast(editingLink ? 'Updated syntax arrow' : 'Added syntax arrow');
  };

  const handleFlipLink = (verseId: string, linkId: string) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: canvas.verses.map((v) =>
        v.id === verseId
          ? {
              ...v,
              links: v.links.map((l) =>
                l.id === linkId ? { ...l, fromWordId: l.toWordId, toWordId: l.fromWordId } : l
              ),
            }
          : v
      ),
    }));
  };

  const handleDeleteLink = (verseId: string, linkId: string) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: canvas.verses.map((v) =>
        v.id === verseId ? { ...v, links: v.links.filter((l) => l.id !== linkId) } : v
      ),
    }));
    setSpotlightLinkId(null);
    showToast('Removed syntax arrow');
  };

  // Nested Phrase & Clause Bracket handlers
  const handleToggleGroupingMode = (verseId: string) => {
    setLinkingFrom(null);
    setGroupingDraft((cur) => (cur?.verseId === verseId ? null : { verseId, wordIds: [] }));
  };

  const handleToggleGroupWord = (verseId: string, wordId: string) => {
    setGroupingDraft((cur) => {
      if (!cur || cur.verseId !== verseId) return { verseId, wordIds: [wordId] };
      const exists = cur.wordIds.includes(wordId);
      const nextIds = exists ? cur.wordIds.filter((id) => id !== wordId) : [...cur.wordIds, wordId];
      // Keep selected wordIds sorted by verse position
      const verse = activeCanvas.verses.find((v) => v.id === verseId);
      if (verse) {
        const orderMap = new Map(verse.words.map((w, i) => [w.id, i]));
        nextIds.sort((a, b) => (orderMap.get(a) ?? 0) - (orderMap.get(b) ?? 0));
      }
      return { verseId, wordIds: nextIds };
    });
  };

  const handleConfirmGroupSelection = () => {
    if (!groupingDraft || groupingDraft.wordIds.length === 0) return;
    setPendingGroupModal({
      verseId: groupingDraft.verseId,
      wordIds: groupingDraft.wordIds,
    });
    setGroupingDraft(null);
  };

  const handleConfirmGroupModal = (payload: {
    wordIds: string[];
    labelArabic: string;
    labelEnglish: string;
    tone: RelationTone;
    level: number;
  }) => {
    if (!pendingGroupModal) return;
    const { verseId, editingGroup } = pendingGroupModal;

    mutateActiveCanvas((canvas) => ({
      ...canvas,
      preferences: { ...canvas.preferences, showGroups: true },
      verses: canvas.verses.map((v) => {
        if (v.id !== verseId) return v;
        const existingGroups = v.groups || [];
        if (editingGroup) {
          return {
            ...v,
            groups: existingGroups.map((g) =>
              g.id === editingGroup.id ? { ...g, ...payload } : g
            ),
          };
        }
        return {
          ...v,
          groups: [
            ...existingGroups,
            {
              id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              ...payload,
            },
          ],
        };
      }),
    }));
    setPendingGroupModal(null);
    showToast(editingGroup ? 'Updated clause bracket' : 'Added clause bracket');
  };

  const handleDeleteGroup = (verseId: string, groupId: string) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: canvas.verses.map((v) =>
        v.id === verseId
          ? { ...v, groups: (v.groups || []).filter((g) => g.id !== groupId) }
          : v
      ),
    }));
    setSpotlightGroupId(null);
    showToast('Removed clause bracket');
  };

  // Export Verse Diagram as PNG or SVG
  const handleExportVerseImage = async (verse: VerseBlockData, format: 'png' | 'svg') => {
    const opts = {
      canvasTitle: activeCanvas.title,
      columns: activeCanvas.preferences.columns,
      isDark,
    };
    if (format === 'svg') {
      downloadVerseSvg(verse, opts);
      showToast(`Exported ${verse.verseKey} as vector SVG`);
    } else {
      const ok = await downloadVersePng(verse, opts);
      showToast(ok ? `Exported ${verse.verseKey} as HD PNG` : 'PNG export failed — try SVG');
    }
  };

  // Apply scholar-verified Quranic Arabic Corpus analysis (with full Undo support)
  const handleApplyCorpusVerse = (
    verseId: string,
    corpus: CorpusVerseAnalysis,
    mode: 'replace' | 'fill-missing'
  ) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      preferences: {
        ...canvas.preferences,
        showArrows: corpus.detectedLinks.length > 0 ? true : canvas.preferences.showArrows,
        showGroups: corpus.detectedGroups.length > 0 ? true : canvas.preferences.showGroups,
        showTags: true,
      },
      verses: canvas.verses.map((v) =>
        v.id === verseId ? applyCorpusToVerseBlock(v, corpus, mode) : v
      ),
    }));
    showToast(
      mode === 'replace'
        ? `Applied real corpus analysis to ${corpus.verseKey} (Ctrl+Z to undo)`
        : `Filled missing analysis on ${corpus.verseKey} (Ctrl+Z to undo)`
    );
  };

  const handleApplyCorpusWord = (
    verseId: string,
    wordId: string,
    corpusWord: CorpusWordAnalysis,
    mode: 'replace' | 'fill-missing'
  ) => {
    updateWord(verseId, wordId, (w) => applyCorpusWordToWordItem(w, corpusWord, mode));
    showToast(`Applied corpus analysis to ${corpusWord.fullText}`);
  };

  const handleApplyTreeToCanvas = (verseId: string, graphs: SyntaxTreeGraph[]) => {
    const targetVerse = activeCanvas.verses.find((v) => v.id === verseId);
    if (!targetVerse) return;
    const { links, groups } = convertSyntaxTreesToCanvasAnnotations(targetVerse, graphs);
    if (links.length === 0 && groups.length === 0) {
      showToast('No inter-word links or phrases found to project onto cards');
      return;
    }
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      preferences: {
        ...canvas.preferences,
        showArrows: links.length > 0 ? true : canvas.preferences.showArrows,
        showGroups: groups.length > 0 ? true : canvas.preferences.showGroups,
      },
      verses: canvas.verses.map((v) =>
        v.id === verseId
          ? {
              ...v,
              links,
              groups,
            }
          : v
      ),
    }));
    const distinctLevels = new Set(groups.map((g) => g.level)).size;
    showToast(
      `Applied ${links.length} syntax arrow${links.length === 1 ? '' : 's'} & ${groups.length} bracket${groups.length === 1 ? '' : 's'} across ${distinctLevels} level${distinctLevels === 1 ? '' : 's'} (Ctrl+Z to undo)`
    );
  };

  // Self-Test Practice Mode toggles
  const handleTogglePracticeMode = () => {
    setLinkingFrom(null);
    setGroupingDraft(null);
    setPracticeMode((prev) => {
      const next = !prev;
      setRevealedWordIds(new Set());
      setPracticeGuesses({});
      showToast(
        next
          ? 'Self-Test active — tap فعل / اسم / حرف to quiz yourself or click Reveal'
          : 'Exited Self-Test mode'
      );
      return next;
    });
  };

  const handlePracticeRevealAll = () => {
    const allIds = new Set(flatExpandedWords.map((item) => item.word.id));
    setRevealedWordIds(allIds);
  };

  const handlePracticeHideAll = () => {
    setRevealedWordIds(new Set());
    setPracticeGuesses({});
  };

  // Verse Mutations
  const handleToggleVerseFullText = (verseId: string) => {
    mutateActiveCanvas(
      (canvas) => ({
        ...canvas,
        verses: canvas.verses.map((v) =>
          v.id === verseId ? { ...v, showFullVerse: !v.showFullVerse } : v
        ),
      }),
      false
    );
  };

  const handleToggleVerseAllTranslations = (verseId: string) => {
    mutateActiveCanvas(
      (canvas) => ({
        ...canvas,
        verses: canvas.verses.map((v) => {
          if (v.id !== verseId) return v;
          const allShown = v.words.every(
            (w) => w.showTranslation ?? canvas.preferences.showTranslations
          );
          return {
            ...v,
            words: v.words.map((w) => ({ ...w, showTranslation: !allShown })),
          };
        }),
      }),
      false
    );
  };

  const handleSetVerseCollapsed = (verseId: string, collapsed: boolean) => {
    mutateActiveCanvas(
      (canvas) => ({
        ...canvas,
        verses: canvas.verses.map((v) => (v.id === verseId ? { ...v, collapsed } : v)),
      }),
      false
    );
  };

  const handleExpandGroup = (verseIds: string[]) => {
    const idSet = new Set(verseIds);
    mutateActiveCanvas(
      (canvas) => ({
        ...canvas,
        verses: canvas.verses.map((v) => (idSet.has(v.id) ? { ...v, collapsed: false } : v)),
      }),
      false
    );
  };

  const handleResetVerse = (verseId: string) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: canvas.verses.map((v) =>
        v.id === verseId
          ? {
              ...v,
              links: [],
              groups: [],
              words: v.words.map((w) => ({
                ...w,
                pos: null,
                posList: [],
                irab: null,
                tags: [],
                notes: '',
                morphemes: undefined,
                sarf: undefined,
                customTranslation: undefined,
              })),
            }
          : v
      ),
    }));
    showToast('Cleared annotations for verse');
  };

  const handleRemoveVerse = (verseId: string) => {
    if (activeCanvas.verses.length <= 1) {
      showToast('A canvas must keep at least one verse');
      return;
    }
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: canvas.verses.filter((v) => v.id !== verseId),
    }));
    if (selectedWordRef?.verseId === verseId) setSelectedWordRef(null);
    showToast('Removed verse from canvas');
  };

  // Quick Jump ("Go to 2:255", "2:255:3", or "28:5-7")
  const handleJumpToVerse = async (query: string) => {
    const normalized = query.trim();
    const wordRefMatch = normalized.match(/^(\d{1,3}):(\d{1,3}):(\d{1,3})$/);
    const lookupKey = wordRefMatch ? `${wordRefMatch[1]}:${wordRefMatch[2]}` : normalized;
    const targetWordPos = wordRefMatch ? Number(wordRefMatch[3]) : null;

    const existing = activeCanvas.verses.find((v) => v.verseKey === lookupKey);
    if (existing) {
      if (existing.collapsed) {
        handleSetVerseCollapsed(existing.id, false);
      }
      if (targetWordPos) {
        const matchedWord = existing.words.find((w) => w.position === targetWordPos);
        if (matchedWord) {
          setSelectedWordRef({ verseId: existing.id, wordId: matchedWord.id });
          setInspectorTab('word');
          setInspectorOpen(true);
        }
      }
      window.setTimeout(() => {
        document
          .getElementById(`verse-${existing.id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }

    const rangeMatch = lookupKey.match(/^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/);
    if (!rangeMatch) {
      showToast('Use Surah:Ayah format, e.g. 2:255, 2:255:3, or 28:5-7');
      return;
    }

    const surahNum = Number(rangeMatch[1]);
    const startAyah = Number(rangeMatch[2]);
    const endAyah = rangeMatch[3] ? Number(rangeMatch[3]) : startAyah;
    const surahMeta = getSurahMeta(surahNum);
    if (!surahMeta || startAyah < 1 || startAyah > surahMeta.versesCount) {
      showToast(`Invalid reference "${normalized}"`);
      return;
    }

    setIsJumping(true);
    try {
      const fetched =
        endAyah > startAyah
          ? await fetchSurahVerses(surahNum, startAyah, Math.min(endAyah, startAyah + 14))
          : [await fetchSingleVerse(`${surahNum}:${startAyah}`)];

      mutateActiveCanvas((canvas) => ({
        ...canvas,
        verses: [...canvas.verses, ...fetched],
      }));
      showToast(`Loaded ${lookupKey} into canvas`);
      const firstAdded = fetched[0];
      if (firstAdded) {
        if (targetWordPos) {
          const matchedWord = firstAdded.words.find((w) => w.position === targetWordPos);
          if (matchedWord) {
            setSelectedWordRef({ verseId: firstAdded.id, wordId: matchedWord.id });
            setInspectorTab('word');
            setInspectorOpen(true);
          }
        }
        window.setTimeout(() => {
          document
            .getElementById(`verse-${firstAdded.id}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to fetch verse');
    } finally {
      setIsJumping(false);
    }
  };

  // Step Prev / Next verse scrolling
  const handleStepVerse = (direction: 'prev' | 'next') => {
    const expandedVerses = activeCanvas.verses.filter((v) => !v.collapsed);
    if (expandedVerses.length === 0) return;

    const currentIdx = selectedWordRef
      ? expandedVerses.findIndex((v) => v.id === selectedWordRef.verseId)
      : 0;
    const baseIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx =
      direction === 'next'
        ? Math.min(expandedVerses.length - 1, baseIdx + 1)
        : Math.max(0, baseIdx - 1);

    const target = expandedVerses[nextIdx];
    if (target) {
      if (target.words[0]) {
        setSelectedWordRef({ verseId: target.id, wordId: target.words[0].id });
      }
      document
        .getElementById(`verse-${target.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Preferences & Canvas-level operations
  const handleUpdatePreferences = (patch: Partial<CanvasPreferences>) => {
    mutateActiveCanvas(
      (canvas) => ({
        ...canvas,
        preferences: { ...canvas.preferences, ...patch },
      }),
      false
    );
  };

  const handleRenameCanvas = (title: string) => {
    mutateActiveCanvas((canvas) => ({ ...canvas, title }));
  };

  const handleCreateCanvas = ({
    title,
    surah,
    verses,
  }: {
    title: string;
    surah?: SurahMeta;
    verses: VerseBlockData[];
  }) => {
    const now = new Date().toISOString();
    const created: TarkeebCanvas = {
      id: `canvas-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      surahNumber: surah?.number,
      surahNameArabic: surah?.nameArabic,
      surahNameEnglish: surah?.nameEnglish,
      createdAt: now,
      updatedAt: now,
      preferences: {
        columns: 3,
        showArrows: true,
        showTranslations: false,
        showTags: true,
        showGroups: true,
      },
      verses,
    };
    setCanvases((prev) => [created, ...prev]);
    setActiveCanvasId(created.id);
    setSelectedWordRef(null);
    setLinkingFrom(null);
    setGroupingDraft(null);
    setPracticeMode(false);
    setActiveView('workspace');
    showToast(`Created "${title}"`);
  };

  const handleAppendVerses = (verses: VerseBlockData[]) => {
    mutateActiveCanvas((canvas) => ({
      ...canvas,
      verses: [...canvas.verses, ...verses],
    }));
    showToast(`Added ${verses.length} verse${verses.length === 1 ? '' : 's'} to canvas`);
  };

  const handleDuplicateCanvas = (id: string) => {
    const original = canvases.find((c) => c.id === id);
    if (!original) return;
    const now = new Date().toISOString();
    const copy: TarkeebCanvas = {
      ...JSON.parse(JSON.stringify(original)),
      id: `canvas-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${original.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    setCanvases((prev) => [copy, ...prev]);
    showToast('Duplicated canvas');
  };

  const handleDeleteCanvas = (id: string) => {
    if (canvases.length <= 1) return;
    setCanvases((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeCanvasId === id && next[0]) {
        setActiveCanvasId(next[0].id);
      }
      return next;
    });
    showToast('Deleted canvas');
  };

  const handleExportCanvas = (canvasToExport: TarkeebCanvas) => {
    const blob = new Blob([JSON.stringify(canvasToExport, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = canvasToExport.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `${safeName || 'tarkeeb-canvas'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported canvas backup JSON');
  };

  const handleImportCanvasFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<TarkeebCanvas>;
      if (!parsed.title || !Array.isArray(parsed.verses) || parsed.verses.length === 0) {
        showToast('Invalid Tarkeeb Canvas JSON file');
        return;
      }
      const now = new Date().toISOString();
      const imported: TarkeebCanvas = {
        id: `canvas-import-${Date.now()}`,
        title: parsed.title,
        surahNumber: parsed.surahNumber,
        surahNameArabic: parsed.surahNameArabic,
        surahNameEnglish: parsed.surahNameEnglish,
        createdAt: parsed.createdAt || now,
        updatedAt: now,
        preferences: parsed.preferences || {
          columns: 3,
          showArrows: true,
          showTranslations: false,
          showTags: true,
          showGroups: true,
        },
        verses: parsed.verses,
      };
      setCanvases((prev) => [imported, ...prev]);
      setActiveCanvasId(imported.id);
      setActiveView('workspace');
      showToast(`Imported "${imported.title}"`);
    } catch {
      showToast('Could not read JSON file');
    }
  };

  // Modal word lookups
  const pendingPairWords = useMemo(() => {
    if (!pendingLinkPair) return null;
    const verse = activeCanvas.verses.find((v) => v.id === pendingLinkPair.verseId);
    if (!verse) return null;
    const fromWord = verse.words.find((w) => w.id === pendingLinkPair.fromWordId);
    const toWord = verse.words.find((w) => w.id === pendingLinkPair.toWordId);
    if (!fromWord || !toWord) return null;
    return { fromWord, toWord };
  }, [activeCanvas.verses, pendingLinkPair]);

  const pendingGroupWords = useMemo(() => {
    if (!pendingGroupModal) return [];
    const verse = activeCanvas.verses.find((v) => v.id === pendingGroupModal.verseId);
    if (!verse) return [];
    return pendingGroupModal.wordIds
      .map((id) => verse.words.find((w) => w.id === id))
      .filter((w): w is VerseBlockData['words'][number] => Boolean(w));
  }, [activeCanvas.verses, pendingGroupModal]);

  const realAnalysisVerse = useMemo(() => {
    if (!realAnalysisModal) return null;
    return activeCanvas.verses.find((v) => v.id === realAnalysisModal.verseId) || null;
  }, [activeCanvas.verses, realAnalysisModal]);

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8f9] text-[#11191f] dark:bg-[#0d1317] dark:text-[#e6edf2]">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onOpenNewCanvas={() => setLoaderModalMode('new-canvas')}
      />

      {activeView === 'workspace' && (
        <>
          <WorkspaceToolbar
            canvas={activeCanvas}
            totalLinksCount={totalLinksCount}
            totalGroupsCount={totalGroupsCount}
            canUndo={undoCount > 0}
            isDark={isDark}
            inspectorOpen={inspectorOpen}
            practiceMode={practiceMode}
            isJumping={isJumping}
            onRenameCanvas={handleRenameCanvas}
            onUpdatePreferences={handleUpdatePreferences}
            onJumpToVerse={handleJumpToVerse}
            onStepVerse={handleStepVerse}
            onOpenAddVerse={() => setLoaderModalMode('append-verses')}
            onTogglePracticeMode={handleTogglePracticeMode}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onUndo={handleUndo}
            onExportCanvas={() => handleExportCanvas(activeCanvas)}
            onToggleTheme={() => setIsDark((d) => !d)}
            onToggleInspector={() => setInspectorOpen((o) => !o)}
          />

          {/* Self-Test Practice Mode Banner */}
          {practiceMode && (
            <div className="border-b border-amber-600/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
                <span>
                  Self-Test Mode ·{' '}
                  <span className="font-mono-tabular font-semibold">
                    {revealedWordIds.size}/{totalVisibleWordsCount}
                  </span>{' '}
                  words revealed · Tap فعل / اسم / حرف above any card to check your memory
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePracticeRevealAll}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-600/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-amber-500/15 dark:border-amber-400/40 cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    Reveal All
                  </button>
                  <button
                    type="button"
                    onClick={handlePracticeHideAll}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-600/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-amber-500/15 dark:border-amber-400/40 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Mask All
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePracticeMode}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
                  >
                    Exit Quiz
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Active Linking Mode Helper Bar */}
          {linkingFrom && (
            <div className="border-b border-teal-600/30 bg-teal-500/10 px-4 py-2 text-xs text-[#0f766e] dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-[#2dd4bf]">
              <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
                <span>
                  Arrow linking active — click a target word card in the same verse to connect them, or press Esc to cancel.
                </span>
                <button
                  type="button"
                  onClick={() => setLinkingFrom(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-teal-600/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-teal-500/15 dark:border-teal-400/40 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Two-Zone Study Workbench */}
          <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:flex-row">
            {/* Left / Primary Zone: Interactive RTL Verse Canvas */}
            <main className="min-w-0 flex-1 px-2.5 pb-12 sm:px-6 sm:pb-16 lg:px-8">
              {groupedVerses.map((group) => {
                if (group.type === 'collapsed-group') {
                  const first = group.verses[0];
                  const last = group.verses[group.verses.length - 1];
                  const label =
                    group.verses.length === 1
                      ? `Verse ${first.verseKey} · collapsed`
                      : `Verses ${first.verseKey}–${last.ayahNumber || last.verseKey} · collapsed`;

                  return (
                    <div
                      key={`collapsed-${first.id}`}
                      className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dde4e8] bg-[#ffffff] px-4 py-2.5 dark:border-[#1f2c34] dark:bg-[#10181d]"
                    >
                      <button
                        type="button"
                        onClick={() => handleExpandGroup(group.verses.map((v) => v.id))}
                        className="inline-flex items-center gap-2 text-xs font-medium text-[#5c707e] transition-colors hover:text-[#11191f] dark:text-[#7e95a3] dark:hover:text-[#eef3f6] cursor-pointer"
                      >
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="font-mono-tabular">{label}</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {group.verses.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => handleSetVerseCollapsed(v.id, false)}
                            title={`Expand verse ${v.verseKey}`}
                            className="font-mono-tabular flex h-7 min-w-7 items-center justify-center rounded-full border border-[#d6dfe4] bg-[#f6f8f9] px-2 text-xs font-medium text-[#2c3f4c] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#253640] dark:bg-[#141f26] dark:text-[#b7c8d3] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
                          >
                            {v.ayahNumber ?? v.verseKey}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }

                const verse = group.verse;
                return (
                  <VerseBlock
                    key={verse.id}
                    verse={verse}
                    preferences={activeCanvas.preferences}
                    selectedWordId={
                      selectedWordRef?.verseId === verse.id ? selectedWordRef.wordId : null
                    }
                    linkingFrom={linkingFrom}
                    groupingDraft={groupingDraft}
                    playingAudioId={playingAudioId}
                    spotlightLinkId={spotlightLinkId}
                    spotlightGroupId={spotlightGroupId}
                    practiceMode={practiceMode}
                    revealedWordIds={revealedWordIds}
                    practiceGuesses={practiceGuesses}
                    onSelectWord={(vId, wId) => {
                      setSelectedWordRef({ verseId: vId, wordId: wId });
                      setInspectorTab('word');
                    }}
                    onToggleWordPos={handleToggleWordPos}
                    onPracticeGuessPos={(wId, pos) =>
                      setPracticeGuesses((prev) => ({
                        ...prev,
                        [wId]: togglePosInList(prev[wId] || [], pos),
                      }))
                    }
                    onPracticeRevealWord={(wId) =>
                      setRevealedWordIds((prev) => {
                        const next = new Set(prev);
                        next.add(wId);
                        return next;
                      })
                    }
                    onAddWordTag={handleAddWordTag}
                    onRemoveWordTag={handleRemoveWordTag}
                    onToggleWordTranslation={handleToggleWordTranslation}
                    onUpdateWordCustomTranslation={handleUpdateWordCustomTranslation}
                    onOpenWordSplitter={(vId, wId) => {
                      setSelectedWordRef({ verseId: vId, wordId: wId });
                      setInspectorTab('word');
                      setInspectorOpen(true);
                    }}
                    onPlayAudio={handlePlayAudio}
                    onResetWord={handleResetWord}
                    onWordLinkClick={handleWordLinkClick}
                    onToggleGroupingMode={handleToggleGroupingMode}
                    onToggleGroupWord={handleToggleGroupWord}
                    onConfirmGroupSelection={handleConfirmGroupSelection}
                    onCancelGroupingMode={() => setGroupingDraft(null)}
                    onEditGroup={(vId, grp) =>
                      setPendingGroupModal({
                        verseId: vId,
                        wordIds: grp.wordIds,
                        editingGroup: grp,
                      })
                    }
                    onDeleteGroup={handleDeleteGroup}
                    onHoverGroup={setSpotlightGroupId}
                    onExportVerseImage={handleExportVerseImage}
                    onToggleVerseFullText={handleToggleVerseFullText}
                    onToggleVerseAllTranslations={handleToggleVerseAllTranslations}
                    onCollapseVerse={(vId) => handleSetVerseCollapsed(vId, true)}
                    onResetVerse={handleResetVerse}
                    onRemoveVerse={handleRemoveVerse}
                    onEditLink={(vId, link) =>
                      setPendingLinkPair({
                        verseId: vId,
                        fromWordId: link.fromWordId,
                        toWordId: link.toWordId,
                        editingLink: link,
                      })
                    }
                    onFlipLink={handleFlipLink}
                    onDeleteLink={handleDeleteLink}
                    onHoverLink={setSpotlightLinkId}
                    onOpenRealAnalysis={(vId, tab = 'reference') =>
                      setRealAnalysisModal({ verseId: vId, initialTab: tab })
                    }
                  />
                );
              })}
            </main>

            {/* Right Zone: Sticky Sidebar (lg+) / Native Slide-Up Bottom Sheet (< lg) */}
            {inspectorOpen && (
              <>
                {/* Mobile backdrop scrim */}
                <div
                  aria-hidden="true"
                  onClick={() => setInspectorOpen(false)}
                  className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px] lg:hidden"
                />
                <div
                  role="dialog"
                  aria-label="Word Inspector"
                  className="fixed inset-x-0 bottom-0 z-50 flex max-h-[82vh] w-full shrink-0 flex-col overflow-hidden rounded-t-3xl border-t border-[#cfd9df] bg-[#ffffff] shadow-2xl lg:sticky lg:top-14 lg:z-auto lg:h-[calc(100vh-3.5rem)] lg:max-h-none lg:w-[355px] lg:rounded-none lg:border-t-0 lg:shadow-none xl:w-[385px] dark:border-[#24343e] dark:bg-[#10181d]"
                >
                  {/* Mobile Sheet Handle & Close Header */}
                  <div className="flex shrink-0 items-center justify-between border-b border-[#e6edf1] px-4 pt-2 pb-1.5 lg:hidden dark:border-[#1c2830]">
                    <span className="text-xs font-semibold text-[#1e2d37] dark:text-[#d5e1e8]">
                      Word Inspector
                    </span>
                    <div
                      aria-hidden="true"
                      className="h-1 w-10 rounded-full bg-[#cfd9df] dark:bg-[#2a3b45]"
                    />
                    <button
                      type="button"
                      onClick={() => setInspectorOpen(false)}
                      aria-label="Close inspector"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5c707e] hover:bg-[#edf2f4] dark:text-[#8ea1ae] dark:hover:bg-[#1a2730] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <InspectorDeck
                      activeTab={inspectorTab}
                      onChangeTab={setInspectorTab}
                      selectedVerse={selectedVerse}
                      selectedWord={selectedWord}
                      allVerses={activeCanvas.verses}
                      playingAudioId={playingAudioId}
                      onTogglePos={handleToggleWordPos}
                      onSetIrab={handleSetWordIrab}
                      onUpdateNotes={handleUpdateWordNotes}
                      onUpdateMorphemes={handleUpdateWordMorphemes}
                      onUpdateSarf={handleUpdateWordSarf}
                      onStartLinkFromSelected={(vId, wId) => {
                        setLinkingFrom({ verseId: vId, wordId: wId });
                        if (window.innerWidth < 1024) setInspectorOpen(false);
                        showToast('Now tap a second word card in the same verse to connect');
                      }}
                      onPlayAudio={handlePlayAudio}
                      onHoverLink={setSpotlightLinkId}
                      onEditLink={(vId, link) =>
                        setPendingLinkPair({
                          verseId: vId,
                          fromWordId: link.fromWordId,
                          toWordId: link.toWordId,
                          editingLink: link,
                        })
                      }
                      onFlipLink={handleFlipLink}
                      onDeleteLink={handleDeleteLink}
                      onHoverGroup={setSpotlightGroupId}
                      onEditGroup={(vId, grp) =>
                        setPendingGroupModal({
                          verseId: vId,
                          wordIds: grp.wordIds,
                          editingGroup: grp,
                        })
                      }
                      onDeleteGroup={handleDeleteGroup}
                      onSelectWord={(vId, wId) => {
                        setSelectedWordRef({ verseId: vId, wordId: wId });
                        setInspectorTab('word');
                      }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {activeView === 'canvases' && (
        <CanvasesView
          canvases={canvases}
          activeCanvasId={activeCanvas.id}
          onOpenCanvas={(id) => {
            setActiveCanvasId(id);
            setSelectedWordRef(null);
            setLinkingFrom(null);
            setGroupingDraft(null);
            setPracticeMode(false);
            setActiveView('workspace');
          }}
          onDuplicateCanvas={handleDuplicateCanvas}
          onDeleteCanvas={handleDeleteCanvas}
          onExportCanvas={handleExportCanvas}
          onImportCanvasFile={handleImportCanvasFile}
          onCreateNew={() => setLoaderModalMode('new-canvas')}
        />
      )}

      {activeView === 'guide' && (
        <GrammarGuideView onReturnToWorkspace={() => setActiveView('workspace')} />
      )}

      {/* Relationship Picker Modal */}
      {pendingLinkPair && pendingPairWords && (
        <RelationPickerModal
          fromWord={pendingPairWords.fromWord}
          toWord={pendingPairWords.toWord}
          initialLabelArabic={pendingLinkPair.editingLink?.labelArabic}
          initialLabelEnglish={pendingLinkPair.editingLink?.labelEnglish}
          initialTone={pendingLinkPair.editingLink?.tone}
          isEditing={Boolean(pendingLinkPair.editingLink)}
          onConfirm={handleConfirmLink}
          onCancel={() => setPendingLinkPair(null)}
        />
      )}

      {/* Nested Phrase & Clause Bracket Picker Modal */}
      {pendingGroupModal && pendingGroupWords.length > 0 && (
        <GroupPickerModal
          selectedWords={pendingGroupWords}
          editingGroup={pendingGroupModal.editingGroup}
          onConfirm={handleConfirmGroupModal}
          onCancel={() => setPendingGroupModal(null)}
        />
      )}

      {/* Keyboard Shortcuts Reference Modal */}
      {shortcutsOpen && <KeyboardShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {/* New Canvas / Add Verses Modal */}
      {loaderModalMode && (
        <NewCanvasModal
          mode={loaderModalMode}
          defaultSurahNumber={activeCanvas.surahNumber || 28}
          onClose={() => setLoaderModalMode(null)}
          onCreateCanvas={handleCreateCanvas}
          onAppendVerses={handleAppendVerses}
        />
      )}

      {/* Scholarly Quranic Arabic Corpus Real Analysis & Compare Drawer */}
      {realAnalysisModal && realAnalysisVerse && (
        <RealAnalysisModal
          verse={realAnalysisVerse}
          initialTab={realAnalysisModal.initialTab}
          onClose={() => setRealAnalysisModal(null)}
          onApplyVerse={handleApplyCorpusVerse}
          onApplySingleWord={handleApplyCorpusWord}
          onApplyTreeToCanvas={handleApplyTreeToCanvas}
        />
      )}

      {/* Subtle Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 inline-flex items-center gap-2 rounded-xl border border-[#cfd9df] bg-[#ffffff] px-3.5 py-2.5 text-xs font-medium text-[#11191f] shadow-lg dark:border-[#2a3b45] dark:bg-[#152128] dark:text-[#eef3f6]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[#0f766e] dark:text-[#2dd4bf]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
