import React, { useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { RELATION_PRESETS } from '../data/grammarTaxonomy';
import { RelationTone, WordItem } from '../types/tarkeeb';

interface RelationPickerModalProps {
  fromWord: WordItem;
  toWord: WordItem;
  initialLabelArabic?: string;
  initialLabelEnglish?: string;
  initialTone?: RelationTone;
  isEditing?: boolean;
  onConfirm: (payload: {
    fromWordId: string;
    toWordId: string;
    labelArabic: string;
    labelEnglish: string;
    tone: RelationTone;
  }) => void;
  onCancel: () => void;
}

export function RelationPickerModal({
  fromWord,
  toWord,
  initialLabelArabic = '',
  initialLabelEnglish = '',
  initialTone = 'teal',
  isEditing = false,
  onConfirm,
  onCancel,
}: RelationPickerModalProps) {
  const [swapped, setSwapped] = useState(false);
  const [customArabic, setCustomArabic] = useState(initialLabelArabic);
  const [customEnglish, setCustomEnglish] = useState(initialLabelEnglish);
  const [tone, setTone] = useState<RelationTone>(initialTone);

  const source = swapped ? toWord : fromWord;
  const target = swapped ? fromWord : toWord;

  const handlePresetClick = (preset: (typeof RELATION_PRESETS)[number]) => {
    onConfirm({
      fromWordId: source.id,
      toWordId: target.id,
      labelArabic: preset.labelArabic,
      labelEnglish: preset.labelEnglish,
      tone: preset.tone,
    });
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ar = customArabic.trim();
    const en = customEnglish.trim();
    if (!ar && !en) return;
    onConfirm({
      fromWordId: source.id,
      toWordId: target.id,
      labelArabic: ar || en,
      labelEnglish: en || ar,
      tone,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="relation-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[#cfd9df] bg-[#ffffff] p-5 shadow-2xl dark:border-[#24343e] dark:bg-[#11191f]"
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <h2 id="relation-modal-title" className="text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
            {isEditing ? 'Edit Syntax Relationship' : 'Connect Words with Syntax Arrow'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close relationship dialog"
            className="rounded-lg p-1 text-[#607482] hover:bg-[#edf2f4] hover:text-[#11191f] dark:hover:bg-[#1b2830] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Source -> Target Preview */}
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#dde4e8] bg-[#f8fafb] px-4 py-3 dark:border-[#213039] dark:bg-[#0c1317]">
          <div className="flex-1 text-center">
            <div className="text-[10px] font-medium text-[#647886] dark:text-[#7e95a3]">From</div>
            <div dir="rtl" className="font-quran text-2xl text-[#11191f] dark:text-[#f0f5f8]">
              {source.text}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSwapped((s) => !s)}
            title="Swap arrow direction"
            className="inline-flex items-center gap-1 rounded-lg border border-[#cfd9df] bg-[#ffffff] px-2.5 py-1.5 text-xs font-medium text-[#2c3f4c] transition-colors hover:border-teal-500 hover:text-[#0f766e] dark:border-[#2a3b45] dark:bg-[#131d23] dark:text-[#c7d6e0] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Flip</span>
          </button>

          <div className="flex-1 text-center">
            <div className="text-[10px] font-medium text-[#647886] dark:text-[#7e95a3]">To</div>
            <div dir="rtl" className="font-quran text-2xl text-[#11191f] dark:text-[#f0f5f8]">
              {target.text}
            </div>
          </div>
        </div>

        {/* Classical Nahw Relationship Presets */}
        <div className="mb-4 max-h-60 space-y-1.5 overflow-y-auto pr-1">
          {RELATION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetClick(preset)}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#e2e9ed] bg-[#fbfcfd] px-3 py-2 text-left transition-colors hover:border-teal-500/60 hover:bg-[#f1f8f7] dark:border-[#1e2c34] dark:bg-[#0e161b] dark:hover:border-teal-400/50 dark:hover:bg-[#132227] cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#11191f] dark:text-[#e6edf2]">
                  {preset.labelEnglish}
                </div>
                <div className="truncate text-[11px] text-[#607482] dark:text-[#7e95a3]">
                  {preset.description}
                </div>
              </div>
              <span className="font-arabic-ui shrink-0 text-base font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                {preset.labelArabic}
              </span>
            </button>
          ))}
        </div>

        {/* Custom Relationship Form */}
        <form
          onSubmit={handleCustomSubmit}
          className="border-t border-[#e2e9ed] pt-3.5 dark:border-[#1e2c34]"
        >
          <div className="mb-2 text-xs font-medium text-[#4a5e6b] dark:text-[#96aab7]">
            Or enter a custom relationship label
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              dir="rtl"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="تسمية عربية"
              className="font-arabic-ui w-36 rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] px-2.5 py-1.5 text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0c1317] dark:text-[#eef3f6]"
            />
            <input
              type="text"
              value={customEnglish}
              onChange={(e) => setCustomEnglish(e.target.value)}
              placeholder="English explanation"
              className="min-w-0 flex-1 rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] px-2.5 py-1.5 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0c1317] dark:text-[#eef3f6]"
            />
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as RelationTone)}
              aria-label="Arrow color tone"
              className="rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] px-2 py-1.5 text-xs text-[#11191f] outline-none dark:border-[#253640] dark:bg-[#0c1317] dark:text-[#eef3f6]"
            >
              <option value="teal">Teal</option>
              <option value="emerald">Emerald</option>
              <option value="amber">Amber</option>
              <option value="sky">Sky</option>
              <option value="violet">Violet</option>
              <option value="rose">Rose</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#0f766e] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0d655e] dark:bg-[#14b8a6] dark:text-[#081214] dark:hover:bg-[#2dd4bf] cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
