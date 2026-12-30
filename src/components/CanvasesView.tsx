import React, { useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Plus, Trash2, Upload } from 'lucide-react';
import { TarkeebCanvas, getWordPosList } from '../types/tarkeeb';

interface CanvasesViewProps {
  canvases: TarkeebCanvas[];
  activeCanvasId: string;
  onOpenCanvas: (id: string) => void;
  onDuplicateCanvas: (id: string) => void;
  onDeleteCanvas: (id: string) => void;
  onExportCanvas: (canvas: TarkeebCanvas) => void;
  onImportCanvasFile: (file: File) => void;
  onCreateNew: () => void;
}

export function CanvasesView({
  canvases,
  activeCanvasId,
  onOpenCanvas,
  onDuplicateCanvas,
  onDeleteCanvas,
  onExportCanvas,
  onImportCanvasFile,
  onCreateNew,
}: CanvasesViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportCanvasFile(file);
    }
    e.target.value = '';
  };

  return (
    <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6">
      {/* Header Row */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#dde4e8] pb-5 dark:border-[#1f2c34]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#11191f] dark:text-[#eef3f6]">
            Saved Canvases
          </h1>
          <p className="mt-1 text-sm text-[#5b6e7c] dark:text-[#849aa8]">
            Stored locally in this browser with automatic saving. Export any canvas as JSON to back up or share.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfd9df] bg-[#ffffff] px-3.5 py-2 text-xs font-medium text-[#1e2d37] transition-colors hover:bg-[#edf2f4] dark:border-[#253640] dark:bg-[#11191f] dark:text-[#d5e1e8] dark:hover:bg-[#19252d] whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0d655e] dark:bg-[#14b8a6] dark:text-[#081214] dark:hover:bg-[#2dd4bf] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Canvas</span>
          </button>
        </div>
      </div>

      {/* Canvases List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {canvases.map((canvas) => {
          const totalWords = canvas.verses.reduce((sum, v) => sum + v.words.length, 0);
          const analyzedWords = canvas.verses.reduce(
            (sum, v) => sum + v.words.filter((w) => getWordPosList(w).length > 0 || w.tags.length > 0).length,
            0
          );
          const totalLinks = canvas.verses.reduce((sum, v) => sum + v.links.length, 0);
          const isCurrent = canvas.id === activeCanvasId;
          const updatedLabel = new Date(canvas.updatedAt).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });

          return (
            <article
              key={canvas.id}
              className={`flex flex-col justify-between rounded-xl border bg-[#ffffff] p-5 transition-colors dark:bg-[#11191f] ${
                isCurrent
                  ? 'border-teal-600/55 dark:border-teal-400/50'
                  : 'border-[#dde4e8] hover:border-[#bccad2] dark:border-[#1f2c34] dark:hover:border-[#2e414d]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-[#11191f] dark:text-[#eef3f6]">
                      {canvas.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5d717f] dark:text-[#7f95a3]">
                      {canvas.surahNameEnglish && <span>{canvas.surahNameEnglish}</span>}
                      {canvas.surahNameEnglish && <span aria-hidden="true">·</span>}
                      <span className="font-mono-tabular">{canvas.verses.length} verses</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {analyzedWords}/{totalWords} words
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{totalLinks} links</span>
                    </div>
                  </div>

                  {canvas.surahNameArabic && (
                    <span className="font-arabic-ui shrink-0 text-xl text-[#0f766e] dark:text-[#2dd4bf]">
                      {canvas.surahNameArabic}
                    </span>
                  )}
                </div>

                {/* Preview of first verse */}
                {canvas.verses[0] && (
                  <p
                    dir="rtl"
                    className="font-quran mt-4 line-clamp-1 text-right text-xl text-[#273844] dark:text-[#c7d6e0]"
                  >
                    {canvas.verses[0].fullText}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#e7eef2] pt-3.5 dark:border-[#1c2830]">
                <span className="text-xs text-[#697d8a] dark:text-[#718896]">
                  Updated {updatedLabel}
                  {isCurrent ? ' · Active' : ''}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenCanvas(canvas.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#edf2f4] px-2.5 py-1.5 text-xs font-semibold text-[#11191f] transition-colors hover:bg-[#dfeaee] dark:bg-[#19252d] dark:text-[#eef3f6] dark:hover:bg-[#22333d] cursor-pointer"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDuplicateCanvas(canvas.id)}
                    title="Duplicate canvas"
                    aria-label="Duplicate canvas"
                    className="rounded-lg p-1.5 text-[#5b6e7c] hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#19252d] dark:hover:text-white cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onExportCanvas(canvas)}
                    title="Export canvas JSON"
                    aria-label="Export canvas JSON"
                    className="rounded-lg p-1.5 text-[#5b6e7c] hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#19252d] dark:hover:text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>

                  {canvases.length > 1 && (
                    confirmDeleteId === canvas.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCanvas(canvas.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(canvas.id)}
                        title="Delete canvas"
                        aria-label="Delete canvas"
                        className="rounded-lg p-1.5 text-[#5b6e7c] hover:bg-rose-50 hover:text-rose-600 dark:text-[#849aa8] dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
