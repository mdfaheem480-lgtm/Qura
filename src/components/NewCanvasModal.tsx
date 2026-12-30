import React, { useMemo, useState } from 'react';
import { BookOpen, FileText, Loader2, Search, X } from 'lucide-react';
import { SURAHS } from '../data/surahs';
import { buildCustomVersesFromText, fetchSurahVerses } from '../services/quranApi';
import { SurahMeta, VerseBlockData } from '../types/tarkeeb';

interface NewCanvasModalProps {
  mode: 'new-canvas' | 'append-verses';
  defaultSurahNumber?: number;
  onClose: () => void;
  onCreateCanvas: (payload: {
    title: string;
    surah?: SurahMeta;
    verses: VerseBlockData[];
  }) => void;
  onAppendVerses: (verses: VerseBlockData[]) => void;
}

export function NewCanvasModal({
  mode,
  defaultSurahNumber = 28,
  onClose,
  onCreateCanvas,
  onAppendVerses,
}: NewCanvasModalProps) {
  const [sourceTab, setSourceTab] = useState<'quran' | 'custom'>('quran');
  const [surahQuery, setSurahQuery] = useState('');
  const [selectedSurahNum, setSelectedSurahNum] = useState(defaultSurahNumber);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(5);
  const [canvasTitle, setCanvasTitle] = useState('');

  const [customTitle, setCustomTitle] = useState('');
  const [customPrefix, setCustomPrefix] = useState('Line');
  const [customText, setCustomText] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedSurah = useMemo(
    () => SURAHS.find((s) => s.number === selectedSurahNum) || SURAHS[0],
    [selectedSurahNum]
  );

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return SURAHS;
    return SURAHS.filter(
      (s) =>
        String(s.number) === q ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q) ||
        s.nameArabic.includes(q)
    );
  }, [surahQuery]);

  const handleSelectSurah = (surah: SurahMeta) => {
    setSelectedSurahNum(surah.number);
    setFromAyah(1);
    setToAyah(Math.min(5, surah.versesCount));
    setErrorMessage(null);
  };

  const handleFetchQuran = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const start = Math.max(1, Math.min(fromAyah, selectedSurah.versesCount));
    const end = Math.max(start, Math.min(toAyah, selectedSurah.versesCount));

    if (end - start + 1 > 30) {
      setErrorMessage('Please load up to 30 verses at a time to keep your canvas fast and focused.');
      return;
    }

    setIsLoading(true);
    try {
      const verses = await fetchSurahVerses(selectedSurah.number, start, end);
      if (mode === 'append-verses') {
        onAppendVerses(verses);
      } else {
        const finalTitle =
          canvasTitle.trim() ||
          `Surah ${selectedSurah.nameEnglish} (${selectedSurah.number}:${start}${end > start ? `–${end}` : ''})`;
        onCreateCanvas({
          title: finalTitle,
          surah: selectedSurah,
          verses,
        });
      }
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to reach Quran.com right now. Check your connection or paste Arabic text instead.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const cleaned = customText.trim();
    if (!cleaned) {
      setErrorMessage('Paste or type at least one line of Arabic text.');
      return;
    }

    const verses = buildCustomVersesFromText(cleaned, customPrefix.trim() || 'Verse');
    if (verses.length === 0 || verses.every((v) => v.words.length === 0)) {
      setErrorMessage('Could not find any Arabic words to tokenize.');
      return;
    }

    if (mode === 'append-verses') {
      onAppendVerses(verses);
    } else {
      onCreateCanvas({
        title: customTitle.trim() || 'Custom Arabic Tarkeeb',
        verses,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loader-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#cfd9df] bg-[#ffffff] shadow-2xl dark:border-[#24343e] dark:bg-[#11191f]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#e1e8ec] px-5 py-4 dark:border-[#1e2c34]">
          <div>
            <h2 id="loader-modal-title" className="text-base font-semibold text-[#11191f] dark:text-[#eef3f6]">
              {mode === 'append-verses' ? 'Add Verses to Current Canvas' : 'Create New Tarkeeb Canvas'}
            </h2>
            <p className="mt-0.5 text-xs text-[#5d717f] dark:text-[#7f95a3]">
              Fetch any Surah and Ayah range with word-by-word Uthmani script and audio, or paste custom Arabic text.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#607482] hover:bg-[#edf2f4] hover:text-[#11191f] dark:hover:bg-[#1b2830] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Source Segmented Tabs */}
        <div className="border-b border-[#e1e8ec] px-5 pt-3 dark:border-[#1e2c34]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setSourceTab('quran');
                setErrorMessage(null);
              }}
              className={`relative inline-flex items-center gap-1.5 pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                sourceTab === 'quran'
                  ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                  : 'text-[#607482] hover:text-[#11191f] dark:text-[#7e95a3] dark:hover:text-[#dce6ec]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fetch from Quran (114 Surahs)</span>
              {sourceTab === 'quran' && (
                <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#0f766e] dark:bg-[#2dd4bf]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceTab('custom');
                setErrorMessage(null);
              }}
              className={`relative inline-flex items-center gap-1.5 pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                sourceTab === 'custom'
                  ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                  : 'text-[#607482] hover:text-[#11191f] dark:text-[#7e95a3] dark:hover:text-[#dce6ec]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paste Custom Arabic Text</span>
              {sourceTab === 'custom' && (
                <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#0f766e] dark:bg-[#2dd4bf]" />
              )}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              {errorMessage}
            </div>
          )}

          {sourceTab === 'quran' ? (
            <form id="quran-fetch-form" onSubmit={handleFetchQuran} className="space-y-4">
              {mode === 'new-canvas' && (
                <div>
                  <label
                    htmlFor="canvas-title-input"
                    className="mb-1 block text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                  >
                    Canvas Name (optional)
                  </label>
                  <input
                    id="canvas-title-input"
                    type="text"
                    value={canvasTitle}
                    onChange={(e) => setCanvasTitle(e.target.value)}
                    placeholder={`e.g. Surah ${selectedSurah.nameEnglish} Practice`}
                    className="w-full rounded-lg border border-[#d6dfe4] bg-[#f8fafb] px-3 py-2 text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                  />
                </div>
              )}

              {/* Searchable Surah Picker */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="surah-search-input"
                    className="text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                  >
                    Select Surah
                  </label>
                  <span className="font-mono-tabular text-xs text-[#607482] dark:text-[#7e95a3]">
                    Selected: {selectedSurah.number}. {selectedSurah.nameEnglish} ({selectedSurah.versesCount} ayat)
                  </span>
                </div>

                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#748895]" />
                  <input
                    id="surah-search-input"
                    type="text"
                    value={surahQuery}
                    onChange={(e) => setSurahQuery(e.target.value)}
                    placeholder="Search by Surah number, English name, or Arabic (e.g. 28, Qasas, يوسف)..."
                    className="w-full rounded-lg border border-[#d6dfe4] bg-[#f8fafb] py-2 pr-3 pl-9 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                  />
                </div>

                <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-[#e1e8ec] bg-[#f8fafb] p-2 sm:grid-cols-2 dark:border-[#1f2c34] dark:bg-[#0c1317]">
                  {filteredSurahs.map((s) => {
                    const active = s.number === selectedSurahNum;
                    return (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => handleSelectSurah(s)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-teal-600/60 bg-teal-500/12 text-[#0f766e] dark:border-teal-400/55 dark:text-[#2dd4bf]'
                            : 'border-transparent bg-[#ffffff] text-[#1f303b] hover:border-[#cfd9df] dark:bg-[#111a20] dark:text-[#d5e1e8] dark:hover:border-[#2a3b45]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">
                            <span className="font-mono-tabular mr-1.5 opacity-65">{s.number}.</span>
                            {s.nameEnglish}
                          </div>
                          <div className="truncate text-[10px] opacity-70">
                            {s.meaning} · {s.versesCount} ayat
                          </div>
                        </div>
                        <span className="font-arabic-ui shrink-0 text-base font-semibold">
                          {s.nameArabic}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ayah Range Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="from-ayah-input"
                    className="mb-1 block text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                  >
                    From Ayah
                  </label>
                  <input
                    id="from-ayah-input"
                    type="number"
                    min={1}
                    max={selectedSurah.versesCount}
                    value={fromAyah}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 1);
                      setFromAyah(val);
                      if (val > toAyah) setToAyah(val);
                    }}
                    className="font-mono-tabular w-full rounded-lg border border-[#d6dfe4] bg-[#f8fafb] px-3 py-2 text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="to-ayah-input"
                    className="mb-1 block text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                  >
                    To Ayah (max {selectedSurah.versesCount})
                  </label>
                  <input
                    id="to-ayah-input"
                    type="number"
                    min={fromAyah}
                    max={selectedSurah.versesCount}
                    value={toAyah}
                    onChange={(e) => setToAyah(Math.max(fromAyah, Number(e.target.value) || fromAyah))}
                    className="font-mono-tabular w-full rounded-lg border border-[#d6dfe4] bg-[#f8fafb] px-3 py-2 text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                  />
                </div>
              </div>

              {/* Quick Range Shortcuts */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#607482] dark:text-[#7e95a3]">Quick ranges:</span>
                {[
                  { label: 'Ayat al-Kursi (2:255)', surah: 2, start: 255, end: 255 },
                  { label: 'Al-Qasas 28:5–6', surah: 28, start: 5, end: 6 },
                  { label: 'Al-Ikhlas 112:1–4', surah: 112, start: 1, end: 4 },
                  { label: 'Al-Asr 103:1–3', surah: 103, start: 1, end: 3 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => {
                      setSelectedSurahNum(q.surah);
                      setFromAyah(q.start);
                      setToAyah(q.end);
                    }}
                    className="rounded-md border border-[#d6dfe4] px-2 py-1 text-[11px] font-medium text-[#2c3f4c] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#24343e] dark:text-[#a8bac6] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </form>
          ) : (
            <form id="custom-text-form" onSubmit={handleCustomSubmit} className="space-y-4">
              {mode === 'new-canvas' && (
                <div>
                  <label
                    htmlFor="custom-canvas-title"
                    className="mb-1 block text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                  >
                    Canvas Name
                  </label>
                  <input
                    id="custom-canvas-title"
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Du'a & Hadith Grammar Practice"
                    className="w-full rounded-lg border border-[#d6dfe4] bg-[#f8fafb] px-3 py-2 text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="custom-prefix-input"
                  className="mb-1 block text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                >
                  Line Reference Label
                </label>
                <input
                  id="custom-prefix-input"
                  type="text"
                  value={customPrefix}
                  onChange={(e) => setCustomPrefix(e.target.value)}
                  placeholder="Line / Verse / Example"
                  className="w-48 rounded-lg border border-[#d6dfe4] bg-[#f8fafb] px-3 py-1.5 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-arabic-textarea"
                  className="mb-1 block text-xs font-medium text-[#30424e] dark:text-[#b7c8d3]"
                >
                  Arabic Text (each new line creates a separate verse block)
                </label>
                <textarea
                  id="custom-arabic-textarea"
                  dir="rtl"
                  rows={5}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ"
                  className="font-quran w-full rounded-xl border border-[#d6dfe4] bg-[#f8fafb] p-3.5 text-right text-2xl text-[#11191f] outline-none focus:border-teal-500 dark:border-[#24343e] dark:bg-[#0c1317] dark:text-[#eef3f6]"
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#e1e8ec] px-5 py-3.5 dark:border-[#1e2c34]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#d6dfe4] px-4 py-2 text-xs font-medium text-[#3b4e5a] transition-colors hover:bg-[#edf2f4] dark:border-[#253640] dark:text-[#a8bac6] dark:hover:bg-[#19252d] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form={sourceTab === 'quran' ? 'quran-fetch-form' : 'custom-text-form'}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0d655e] disabled:opacity-60 dark:bg-[#14b8a6] dark:text-[#081214] dark:hover:bg-[#2dd4bf] cursor-pointer"
          >
            {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {isLoading
                ? 'Fetching Verses...'
                : mode === 'append-verses'
                  ? 'Add to Canvas'
                  : 'Create Canvas'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
