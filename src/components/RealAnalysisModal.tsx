import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookCheck,
  Check,
  CheckCircle2,
  Download,
  GitBranch,
  GitCompare,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import {
  CorpusLoadStatus,
  CorpusVerseAnalysis,
  CorpusWordAnalysis,
  FieldCompareStatus,
  compareVerseWithCorpus,
  extractQuranVerseKey,
  getVerseCorpusAnalysis,
} from '../services/corpusMorphology';
import { SyntaxTreeGraph } from '../services/corpusSyntaxTree';
import { IrabCase, PartOfSpeech, VerseBlockData } from '../types/tarkeeb';
import { CorpusSyntaxTreeView } from './CorpusSyntaxTreeView';

export type RealAnalysisTab = 'reference' | 'tree' | 'compare';

interface RealAnalysisModalProps {
  verse: VerseBlockData;
  initialTab?: RealAnalysisTab;
  onClose: () => void;
  onApplyVerse: (
    verseId: string,
    corpus: CorpusVerseAnalysis,
    mode: 'replace' | 'fill-missing'
  ) => void;
  onApplySingleWord: (
    verseId: string,
    wordId: string,
    corpusWord: CorpusWordAnalysis,
    mode: 'replace' | 'fill-missing'
  ) => void;
  onApplyTreeToCanvas: (verseId: string, graphs: SyntaxTreeGraph[]) => void;
}

const ARABIC_RUN_RE =
  /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*)/g;

const ARABIC_CHAR_TEST_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

function renderMixedBidiText(text: string) {
  return text.split(ARABIC_RUN_RE).map((part, idx) =>
    ARABIC_CHAR_TEST_RE.test(part) ? (
      <bdi key={idx} dir="rtl" className="font-arabic-ui text-[13px] font-medium">
        {part}
      </bdi>
    ) : (
      part
    )
  );
}

const POS_LABEL: Record<PartOfSpeech, { arabic: string; english: string; toneClass: string }> = {
  fil: {
    arabic: 'فعل',
    english: "Fi'l",
    toneClass:
      'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/35 dark:text-amber-300',
  },
  ism: {
    arabic: 'اسم',
    english: 'Ism',
    toneClass:
      'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/35 dark:text-emerald-300',
  },
  harf: {
    arabic: 'حرف',
    english: 'Harf',
    toneClass:
      'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:border-sky-400/35 dark:text-sky-300',
  },
};

const IRAB_LABEL: Record<IrabCase, { arabic: string; english: string }> = {
  raf: { arabic: 'مرفوع', english: "Raf'" },
  nasb: { arabic: 'منصوب', english: 'Nasb' },
  jarr: { arabic: 'مجرور', english: 'Jarr' },
  jazm: { arabic: 'مجزوم', english: 'Jazm' },
  mabni: { arabic: 'مبني', english: 'Mabni' },
};

const LINK_TONE_BADGE: Record<string, string> = {
  emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  teal: 'border-teal-500/35 bg-teal-500/10 text-teal-800 dark:text-teal-300',
  sky: 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  amber: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  violet: 'border-violet-500/35 bg-violet-500/10 text-violet-800 dark:text-violet-300',
  rose: 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300',
};

const STATUS_MESSAGES: Record<CorpusLoadStatus, string> = {
  'checking-cache': 'Checking offline Quranic Corpus cache…',
  downloading: 'Downloading Quranic Arabic Corpus (~1 MB · saved offline after first load)…',
  indexing: 'Indexing 6,236 Quranic verses…',
  ready: 'Ready',
};

function CompareCell({
  label,
  status,
  userValue,
  corpusValue,
}: {
  label: string;
  status: FieldCompareStatus;
  userValue: string;
  corpusValue: string;
}) {
  if (status === 'na') {
    return (
      <div className="rounded-lg border border-[#e3eaee] bg-[#f8fafb] px-2.5 py-2 dark:border-[#1d2a32] dark:bg-[#0e151a]">
        <div className="text-[10px] font-medium uppercase tracking-wider text-[#748896]">
          {label}
        </div>
        <div className="mt-1 text-xs text-[#748896]">—</div>
      </div>
    );
  }

  const badgeStyle =
    status === 'match'
      ? 'border-emerald-500/35 bg-emerald-500/8 dark:border-emerald-400/30 dark:bg-emerald-500/10'
      : status === 'mismatch'
        ? 'border-rose-500/40 bg-rose-500/8 dark:border-rose-400/35 dark:bg-rose-500/10'
        : 'border-[#d6dfe4] bg-[#f8fafb] dark:border-[#24343e] dark:bg-[#10181d]';

  return (
    <div className={`rounded-lg border px-2.5 py-2 ${badgeStyle}`}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-medium uppercase tracking-wider text-[#647886] dark:text-[#869ba8]">
          {label}
        </span>
        {status === 'match' && (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        )}
        {status === 'mismatch' && (
          <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
        )}
        {status === 'missing' && (
          <span className="text-[10px] font-medium text-[#7c909d]">Not set</span>
        )}
      </div>

      {status === 'match' ? (
        <div className="mt-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {corpusValue}
        </div>
      ) : status === 'mismatch' ? (
        <div className="mt-1 space-y-0.5 text-xs">
          <div className="text-rose-700 line-through decoration-rose-500/60 dark:text-rose-300">
            Yours: {userValue}
          </div>
          <div className="font-semibold text-[#11191f] dark:text-[#eef3f6]">
            Corpus: {corpusValue}
          </div>
        </div>
      ) : (
        <div className="mt-1 text-xs font-medium text-[#3c505e] dark:text-[#b4c6d1]">
          Corpus: <span className="font-semibold text-[#11191f] dark:text-[#eef3f6]">{corpusValue}</span>
        </div>
      )}
    </div>
  );
}

export function RealAnalysisModal({
  verse,
  initialTab = 'reference',
  onClose,
  onApplyVerse,
  onApplySingleWord,
  onApplyTreeToCanvas,
}: RealAnalysisModalProps) {
  const [activeTab, setActiveTab] = useState<RealAnalysisTab>(initialTab);
  const [loadStatus, setLoadStatus] = useState<CorpusLoadStatus>('checking-cache');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [corpus, setCorpus] = useState<CorpusVerseAnalysis | null>(null);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [appliedWordIds, setAppliedWordIds] = useState<Set<string>>(new Set());
  const [reloadNonce, setReloadNonce] = useState(0);

  const quranRef = useMemo(() => extractQuranVerseKey(verse), [verse]);

  useEffect(() => {
    let cancelled = false;
    if (!quranRef) {
      setLoading(false);
      setCorpus(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    getVerseCorpusAnalysis(quranRef.surahNumber, quranRef.ayahNumber, (st) => {
      if (!cancelled) setLoadStatus(st);
    })
      .then((data) => {
        if (!cancelled) {
          setCorpus(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load Quranic Corpus analysis');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [quranRef, reloadNonce]);

  const comparison = useMemo(() => {
    if (!corpus) return null;
    return compareVerseWithCorpus(verse, corpus);
  }, [verse, corpus]);

  const wordByPosition = useMemo(() => {
    const map = new Map<number, VerseBlockData['words'][number]>();
    verse.words.forEach((w, idx) => {
      map.set(w.position, w);
      if (!map.has(idx + 1)) map.set(idx + 1, w);
    });
    return map;
  }, [verse.words]);

  const handleApplyOne = (
    wordId: string,
    cw: CorpusWordAnalysis,
    mode: 'replace' | 'fill-missing'
  ) => {
    onApplySingleWord(verse.id, wordId, cw, mode);
    setAppliedWordIds((prev) => {
      const next = new Set(prev);
      next.add(wordId);
      return next;
    });
  };

  const filteredCompareWords = useMemo(() => {
    if (!comparison) return [];
    if (!onlyDifferences) return comparison.words;
    return comparison.words.filter(
      (w) =>
        w.posStatus === 'mismatch' ||
        w.posStatus === 'missing' ||
        w.irabStatus === 'mismatch' ||
        w.irabStatus === 'missing' ||
        w.rootStatus === 'mismatch' ||
        w.rootStatus === 'missing' ||
        w.morphemeStatus === 'mismatch' ||
        w.morphemeStatus === 'missing'
    );
  }, [comparison, onlyDifferences]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#070c0f]/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Real Quranic grammar analysis for ${verse.verseKey}`}
        className={`flex h-full w-full flex-col border-l border-[#cfd9df] bg-[#f6f8f9] text-[#11191f] shadow-2xl transition-[max-width] duration-200 dark:border-[#22313b] dark:bg-[#0d1317] dark:text-[#e6edf2] ${
          activeTab === 'tree' ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-2 sm:gap-4 border-b border-[#dde4e8] bg-[#ffffff] px-3 py-2.5 sm:px-5 sm:py-4 dark:border-[#1f2c34] dark:bg-[#10181d]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-teal-600/30 bg-teal-500/10 px-1.5 py-0.5 sm:px-2 text-[11px] sm:text-xs font-semibold text-[#0f766e] dark:border-teal-400/30 dark:text-[#2dd4bf]">
                <BookCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Real </span>Analysis
              </span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#11191f] dark:text-[#eef3f6]">
                Ayah {verse.verseKey}
              </span>
              <span className="hidden sm:inline text-xs text-[#647886] dark:text-[#869ba8]">
                ·{' '}
                {activeTab === 'tree' &&
                quranRef &&
                quranRef.surahNumber >= 10 &&
                quranRef.surahNumber <= 58
                  ? 'NoorBayan Extended Quranic Treebank'
                  : 'Quranic Arabic Corpus (University of Leeds)'}
              </span>
            </div>
            <p className="mt-1 hidden sm:block text-xs text-[#5d717f] dark:text-[#8ca1ae]">
              Scholar-verified morphology, I&apos;rab case &amp; mood, roots, morpheme splits, and detected syntax pairs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close real analysis panel"
            className="rounded-lg p-1.5 text-[#5e7280] transition-colors hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#1a262e] dark:hover:text-[#eef3f6] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Full Verse Context Strip */}
        <div className="border-b border-[#dde4e8] bg-[#fbfcfd] px-3 py-2 sm:px-5 sm:py-3 dark:border-[#1f2c34] dark:bg-[#0f161b]">
          <p
            dir="rtl"
            className="font-quran text-right text-base sm:text-xl leading-[1.9] sm:leading-[2.1] text-[#11191f] dark:text-[#f0f5f8]"
          >
            {verse.fullText}
          </p>
          {verse.translationText && (
            <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs leading-relaxed text-[#556977] dark:text-[#91a5b2] line-clamp-2 sm:line-clamp-none">
              {verse.translationText}
            </p>
          )}
        </div>

        {/* Mode Tabs */}
        {quranRef && (
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[#dde4e8] bg-[#ffffff] px-3 py-1.5 sm:px-5 sm:py-2.5 dark:border-[#1f2c34] dark:bg-[#10181d]">
            <div className="inline-flex w-full sm:w-auto rounded-lg border border-[#d6dfe4] bg-[#f4f7f9] p-0.5 dark:border-[#24343e] dark:bg-[#0c1216]">
              <button
                type="button"
                onClick={() => setActiveTab('reference')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-md px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'reference'
                    ? 'bg-[#ffffff] text-[#0f766e] shadow-xs dark:bg-[#18242c] dark:text-[#2dd4bf]'
                    : 'text-[#5b6f7d] hover:text-[#11191f] dark:text-[#8ba0ad] dark:hover:text-[#eef3f6]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span><span className="hidden sm:inline">Reference </span>Breakdown</span>
                {corpus && (
                  <span className="font-mono-tabular text-[10px] sm:text-[11px] opacity-75">
                    ({corpus.words.length})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tree')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-md px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'tree'
                    ? 'bg-[#ffffff] text-[#0f766e] shadow-xs dark:bg-[#18242c] dark:text-[#2dd4bf]'
                    : 'text-[#5b6f7d] hover:text-[#11191f] dark:text-[#8ba0ad] dark:hover:text-[#eef3f6]'
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span><span className="hidden sm:inline">Syntax </span>Tree</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('compare')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-md px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'compare'
                    ? 'bg-[#ffffff] text-[#0f766e] shadow-xs dark:bg-[#18242c] dark:text-[#2dd4bf]'
                    : 'text-[#5b6f7d] hover:text-[#11191f] dark:text-[#8ba0ad] dark:hover:text-[#eef3f6]'
                }`}
              >
                <GitCompare className="h-3.5 w-3.5" />
                <span>Compare<span className="hidden sm:inline"> with My Tarkeeb</span></span>
                {comparison && comparison.attemptedCount > 0 && (
                  <span
                    className={`font-mono-tabular rounded px-1.5 py-0.2 text-[10px] font-bold ${
                      comparison.accuracyPct >= 80
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : comparison.accuracyPct >= 50
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {comparison.accuracyPct}%
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'compare' && comparison && (
              <label className="inline-flex items-center gap-2 text-xs text-[#556977] dark:text-[#91a5b2] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyDifferences}
                  onChange={(e) => setOnlyDifferences(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#b8c7d0] accent-[#0f766e]"
                />
                Show differences &amp; missing only
              </label>
            )}
          </div>
        )}

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 sm:px-5 sm:py-4">
          {!quranRef ? (
            <div className="mx-auto my-12 max-w-md rounded-2xl border border-[#dde4e8] bg-[#ffffff] p-6 text-center dark:border-[#1f2c34] dark:bg-[#11191f]">
              <AlertCircle className="mx-auto h-8 w-8 text-amber-500" />
              <h3 className="mt-3 text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
                Available for Quranic Verses (1:1–114:6)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5e7280] dark:text-[#8ba0ad]">
                This verse block was created from custom text (&ldquo;{verse.verseKey}&rdquo;). Load any Surah or Ayah using the Surah picker or Jump bar (e.g., <span className="font-mono-tabular font-semibold">2:255</span>) to view scholar-verified Quranic Arabic Corpus analysis.
              </p>
            </div>
          ) : activeTab === 'tree' ? (
            <CorpusSyntaxTreeView
              verse={verse}
              surahNumber={quranRef.surahNumber}
              ayahNumber={quranRef.ayahNumber}
              corpusAnalysis={corpus}
              onApplyTreeToCanvas={onApplyTreeToCanvas}
            />
          ) : loading ? (
            <div className="mx-auto my-16 flex max-w-md flex-col items-center rounded-2xl border border-[#dde4e8] bg-[#ffffff] p-8 text-center dark:border-[#1f2c34] dark:bg-[#11191f]">
              <Loader2 className="h-8 w-8 animate-spin text-[#0f766e] dark:text-[#2dd4bf]" />
              <p className="mt-4 text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
                Loading Scholarly Analysis
              </p>
              <p className="mt-1.5 text-xs text-[#5e7280] dark:text-[#8ba0ad]">
                {STATUS_MESSAGES[loadStatus]}
              </p>
            </div>
          ) : error ? (
            <div className="mx-auto my-12 max-w-md rounded-2xl border border-rose-500/30 bg-[#ffffff] p-6 text-center dark:bg-[#11191f]">
              <AlertCircle className="mx-auto h-8 w-8 text-rose-500" />
              <h3 className="mt-3 text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
                Could not load Quranic Corpus
              </h3>
              <p className="mt-1.5 text-xs text-[#5e7280] dark:text-[#8ba0ad]">{error}</p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d625b] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Download
              </button>
            </div>
          ) : corpus && activeTab === 'reference' ? (
            <div className="space-y-5">
              {/* Detected Syntax Relations Strip */}
              {corpus.detectedLinks.length > 0 && (
                <div className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-4 dark:border-[#1f2c34] dark:bg-[#11191f]">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#556977] dark:text-[#8ea3b0]">
                      Detected Grammatical Pairs ({corpus.detectedLinks.length})
                    </h3>
                    <span className="text-[11px] text-[#6d8290] dark:text-[#7f95a3]">
                      Rule-verified from Corpus tags
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {corpus.detectedLinks.map((lnk, idx) => {
                      const fromW = corpus.words.find((w) => w.wordIndex === lnk.fromPosition);
                      const toW = corpus.words.find((w) => w.wordIndex === lnk.toPosition);
                      const badgeCls =
                        LINK_TONE_BADGE[lnk.tone] || LINK_TONE_BADGE.teal;
                      return (
                        <div
                          key={`${lnk.fromPosition}-${lnk.toPosition}-${idx}`}
                          className="rounded-lg border border-[#e3eaee] bg-[#f9fbfc] p-2.5 dark:border-[#1e2c35] dark:bg-[#0e151a]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              dir="ltr"
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}
                            >
                              <bdi dir="rtl" className="font-arabic-ui">{lnk.labelArabic}</bdi>
                              <span aria-hidden="true">·</span>
                              <bdi dir="ltr">{lnk.labelEnglish}</bdi>
                            </span>
                            <span dir="ltr" className="font-mono-tabular text-[10px] text-[#738794]">
                              #{lnk.fromPosition}→#{lnk.toPosition}
                            </span>
                          </div>
                          {fromW && toW && (
                            <div
                              dir="rtl"
                              className="mt-1.5 flex items-center gap-2 font-quran text-lg text-[#11191f] dark:text-[#f0f5f8]"
                            >
                              <span>{fromW.fullText}</span>
                              <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#0f766e] dark:text-[#2dd4bf]" />
                              <span>{toW.fullText}</span>
                            </div>
                          )}
                          <p dir="ltr" className="mt-1 text-left text-[11px] leading-relaxed text-[#5e7280] dark:text-[#8ca1ae]">
                            {renderMixedBidiText(lnk.explanation)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Word-by-Word Scholarly Breakdown */}
              <div className="space-y-3">
                {corpus.words.map((cw) => {
                  const targetWord = wordByPosition.get(cw.wordIndex);
                  const wasApplied = targetWord ? appliedWordIds.has(targetWord.id) : false;

                  return (
                    <div
                      key={cw.wordIndex}
                      className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-4 dark:border-[#1f2c34] dark:bg-[#11191f]"
                    >
                      {/* Word Header Row */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular flex h-6 min-w-6 items-center justify-center rounded-md border border-[#d6dfe4] bg-[#f4f7f9] px-1.5 text-[11px] font-semibold text-[#5b6f7d] dark:border-[#24343e] dark:bg-[#141f26] dark:text-[#8ea3b0]">
                            {cw.wordIndex}
                          </span>
                          <span
                            dir="rtl"
                            className="font-quran text-2xl leading-snug text-[#11191f] dark:text-[#f3f7fa]"
                          >
                            {cw.fullText}
                          </span>
                          {targetWord?.fetchedTranslation && (
                            <span className="text-xs text-[#647886] dark:text-[#869ba8]">
                              &ldquo;{targetWord.fetchedTranslation}&rdquo;
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {cw.posList.map((posItem) => {
                            const itemMeta = POS_LABEL[posItem];
                            return (
                              <span
                                key={posItem}
                                dir="ltr"
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${itemMeta.toneClass}`}
                              >
                                <bdi dir="rtl" className="font-arabic-ui">{itemMeta.arabic}</bdi>
                                <span aria-hidden="true">·</span>
                                <span>{itemMeta.english}</span>
                              </span>
                            );
                          })}
                          {cw.irab && (
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-1 rounded-md border border-[#cfd9df] bg-[#f4f7f9] px-2 py-0.5 text-xs font-semibold text-[#23333d] dark:border-[#2a3c47] dark:bg-[#162229] dark:text-[#d5e2ea]"
                            >
                              <bdi dir="rtl" className="font-arabic-ui">{cw.irabArabic}</bdi>
                              <span aria-hidden="true">·</span>
                              <span>{IRAB_LABEL[cw.irab].english}</span>
                            </span>
                          )}
                          {targetWord && (
                            <button
                              type="button"
                              onClick={() => handleApplyOne(targetWord.id, cw, 'replace')}
                              title="Apply this word's analysis to your canvas card"
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                wasApplied
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-[#cfd9df] bg-[#ffffff] text-[#354957] hover:border-teal-500 hover:text-[#0f766e] dark:border-[#2a3c47] dark:bg-[#141f26] dark:text-[#b4c6d1] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf]'
                              }`}
                            >
                              {wasApplied ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  Applied
                                </>
                              ) : (
                                <>
                                  <Download className="h-3 w-3" />
                                  Apply word
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Morpheme Breakdown Row */}
                      <div className="mt-3">
                        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6d8290] dark:text-[#7f95a3]">
                          Morpheme Segments ({cw.segments.length})
                        </div>
                        <div dir="rtl" className="flex flex-wrap gap-2">
                          {cw.segments.map((seg, sIdx) => {
                            const segTone = POS_LABEL[seg.pos].toneClass;
                            return (
                              <div
                                key={`${cw.wordIndex}-seg-${sIdx}`}
                                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${segTone}`}
                              >
                                <span className="font-quran text-lg leading-none">{seg.text}</span>
                                <div dir="ltr" className="text-left leading-tight">
                                  <div className="text-[11px] font-semibold">{seg.roleArabic}</div>
                                  <div className="text-[10px] opacity-85">{seg.roleEnglish}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Sarf & Grammatical Properties Strip */}
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#ebf0f3] pt-3 text-xs sm:grid-cols-4 dark:border-[#1c2830]">
                        {cw.root && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Root · جذر
                            </span>
                            <span
                              dir="rtl"
                              className="font-quran text-base font-semibold text-[#11191f] dark:text-[#eef3f6]"
                            >
                              {cw.root}
                            </span>
                          </div>
                        )}
                        {cw.lemma && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Lemma · أصل
                            </span>
                            <span
                              dir="rtl"
                              className="font-quran text-base text-[#11191f] dark:text-[#eef3f6]"
                            >
                              {cw.lemma}
                            </span>
                          </div>
                        )}
                        {cw.verbForm && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Verb Form
                            </span>
                            <span className="font-medium text-[#11191f] dark:text-[#eef3f6]">
                              {cw.verbForm}
                            </span>
                          </div>
                        )}
                        {cw.personGenderNumber && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Agreement
                            </span>
                            <span dir="ltr" className="inline-flex flex-wrap items-center gap-1 font-medium text-[#11191f] dark:text-[#eef3f6]">
                              {cw.personGenderNumber.includes(' · ') ? (
                                <>
                                  <bdi dir="rtl" className="font-arabic-ui">
                                    {cw.personGenderNumber.split(' · ')[0]}
                                  </bdi>
                                  <span aria-hidden="true">·</span>
                                  <bdi dir="ltr">{cw.personGenderNumber.split(' · ').slice(1).join(' · ')}</bdi>
                                </>
                              ) : (
                                cw.personGenderNumber
                              )}
                            </span>
                          </div>
                        )}
                        {cw.voice && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Voice
                            </span>
                            <span dir="ltr" className="inline-flex items-center gap-1 font-medium text-[#11191f] dark:text-[#eef3f6]">
                              <bdi dir="rtl" className="font-arabic-ui">
                                {cw.voice === 'passive' ? 'مبني للمجهول' : 'مبني للمعلوم'}
                              </bdi>
                              <span aria-hidden="true">·</span>
                              <span>{cw.voice === 'passive' ? 'Passive' : 'Active'}</span>
                            </span>
                          </div>
                        )}
                        {cw.definiteness && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Definiteness
                            </span>
                            <span dir="ltr" className="inline-flex items-center gap-1 font-medium text-[#11191f] dark:text-[#eef3f6]">
                              <bdi dir="rtl" className="font-arabic-ui">
                                {cw.definiteness === 'definite' ? 'معرفة' : 'نكرة'}
                              </bdi>
                              <span aria-hidden="true">·</span>
                              <span>{cw.definiteness === 'definite' ? 'Definite' : 'Indefinite'}</span>
                            </span>
                          </div>
                        )}
                        {cw.impliedPronoun && (
                          <div className="col-span-2">
                            <span className="block text-[10px] uppercase tracking-wider text-[#748896]">
                              Implied Pronoun · ضمير مستتر
                            </span>
                            <span dir="ltr" className="inline-flex items-center gap-1 font-medium text-[#0f766e] dark:text-[#2dd4bf]">
                              {cw.impliedPronoun}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : corpus && comparison && activeTab === 'compare' ? (
            <div className="space-y-4">
              {/* Scorecard */}
              <div className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-4 dark:border-[#1f2c34] dark:bg-[#11191f]">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-[#e3eaee] bg-[#f8fafb] p-3 dark:border-[#1e2c35] dark:bg-[#0e151a]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#647886]">
                      Accuracy
                    </div>
                    <div className="font-mono-tabular mt-1 text-xl font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                      {comparison.attemptedCount > 0 ? `${comparison.accuracyPct}%` : '—'}
                    </div>
                    <div className="text-[11px] text-[#6d8290]">
                      on {comparison.attemptedCount} checked
                    </div>
                  </div>

                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Matches
                    </div>
                    <div className="font-mono-tabular mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300">
                      {comparison.matchedCount}
                    </div>
                    <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                      verified right
                    </div>
                  </div>

                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/8 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      Differences
                    </div>
                    <div className="font-mono-tabular mt-1 text-xl font-bold text-rose-700 dark:text-rose-300">
                      {comparison.mismatchCount}
                    </div>
                    <div className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                      worth reviewing
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#e3eaee] bg-[#f8fafb] p-3 dark:border-[#1e2c35] dark:bg-[#0e151a]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#647886]">
                      Remaining
                    </div>
                    <div className="font-mono-tabular mt-1 text-xl font-bold text-[#334654] dark:text-[#c7d6df]">
                      {comparison.missingCount}
                    </div>
                    <div className="text-[11px] text-[#6d8290]">not tagged yet</div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-[#647886] dark:text-[#869ba8]">
                    <span>Verse check completion</span>
                    <span className="font-mono-tabular font-semibold">
                      {comparison.attemptedCount}/{comparison.totalChecks} fields ({comparison.completionPct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#e6edf1] dark:bg-[#1b2730]">
                    <div className="flex h-full">
                      <div
                        className="bg-emerald-500 transition-all"
                        style={{
                          width: `${
                            comparison.totalChecks > 0
                              ? (comparison.matchedCount / comparison.totalChecks) * 100
                              : 0
                          }%`,
                        }}
                      />
                      <div
                        className="bg-rose-500 transition-all"
                        style={{
                          width: `${
                            comparison.totalChecks > 0
                              ? (comparison.mismatchCount / comparison.totalChecks) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-word Comparison Rows */}
              {filteredCompareWords.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    All checked fields match the Quranic Arabic Corpus!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCompareWords.map((row) => {
                    const cw = row.corpusWord;
                    if (!cw) return null;
                    const hasIssue =
                      row.posStatus === 'mismatch' ||
                      row.posStatus === 'missing' ||
                      row.irabStatus === 'mismatch' ||
                      row.irabStatus === 'missing' ||
                      row.rootStatus === 'mismatch' ||
                      row.rootStatus === 'missing' ||
                      row.morphemeStatus === 'mismatch' ||
                      row.morphemeStatus === 'missing';

                    return (
                      <div
                        key={row.wordId}
                        className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-3.5 dark:border-[#1f2c34] dark:bg-[#11191f]"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono-tabular flex h-6 min-w-6 items-center justify-center rounded-md border border-[#d6dfe4] bg-[#f4f7f9] px-1.5 text-[11px] font-semibold text-[#5b6f7d] dark:border-[#24343e] dark:bg-[#141f26] dark:text-[#8ea3b0]">
                              {row.position}
                            </span>
                            <span
                              dir="rtl"
                              className="font-quran text-2xl leading-snug text-[#11191f] dark:text-[#f0f5f8]"
                            >
                              {row.userText}
                            </span>
                          </div>
                          {hasIssue ? (
                            <button
                              type="button"
                              onClick={() => handleApplyOne(row.wordId, cw, 'replace')}
                              className="inline-flex items-center gap-1 rounded-md border border-teal-600/35 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-teal-500/20 dark:border-teal-400/35 dark:text-[#2dd4bf] cursor-pointer"
                            >
                              <Wand2 className="h-3 w-3" />
                              Sync to Corpus
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              All matched
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <CompareCell
                            label="POS · قسم"
                            status={row.posStatus}
                            userValue={
                              row.userPosList.length > 0
                                ? row.userPosList
                                    .map((p) => `${POS_LABEL[p].arabic}`)
                                    .join(' + ')
                                : '—'
                            }
                            corpusValue={cw.posList
                              .map((p) => `${POS_LABEL[p].arabic}`)
                              .join(' + ')}
                          />
                          <CompareCell
                            label="I'rab · إعراب"
                            status={row.irabStatus}
                            userValue={
                              row.userIrab
                                ? `${IRAB_LABEL[row.userIrab].arabic} (${IRAB_LABEL[row.userIrab].english})`
                                : '—'
                            }
                            corpusValue={
                              cw.irab
                                ? `${IRAB_LABEL[cw.irab].arabic} (${IRAB_LABEL[cw.irab].english})`
                                : '—'
                            }
                          />
                          <CompareCell
                            label="Root · جذر"
                            status={row.rootStatus}
                            userValue={row.userRoot || '—'}
                            corpusValue={cw.root || '—'}
                          />
                          <CompareCell
                            label="Morphemes"
                            status={row.morphemeStatus}
                            userValue={`${row.userMorphemeCount} part${row.userMorphemeCount === 1 ? '' : 's'}`}
                            corpusValue={
                              cw.cardMorphemes
                                ? `${cw.cardMorphemes.length} parts (${cw.cardMorphemes.map((m) => m.text).join(' + ')})`
                                : '1 part'
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Sticky Footer Actions */}
        {quranRef && corpus && !loading && !error && (
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-t border-[#dde4e8] bg-[#ffffff] px-3 py-2.5 sm:px-5 sm:py-3.5 dark:border-[#1f2c34] dark:bg-[#10181d]">
            <p className="hidden sm:block text-[11px] text-[#647886] dark:text-[#869ba8]">
              Applying updates your canvas with full Undo support (<span className="font-mono-tabular">Ctrl+Z</span>). Personal notes &amp; translations stay intact.
            </p>
            <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onApplyVerse(verse.id, corpus, 'fill-missing');
                  onClose();
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#cfd9df] bg-[#ffffff] px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#1d2e38] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#2a3b45] dark:bg-[#141f26] dark:text-[#dce6ec] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Fill Missing
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyVerse(verse.id, corpus, 'replace');
                  onClose();
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0f766e] px-3 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white transition-colors hover:bg-[#0d625b] cursor-pointer"
              >
                <BookCheck className="h-3.5 w-3.5" />
                Apply Full Analysis
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
