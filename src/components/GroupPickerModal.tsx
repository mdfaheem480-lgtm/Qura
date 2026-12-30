import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PHRASE_GROUP_PRESETS } from '../data/grammarTaxonomy';
import { PhraseGroup, RelationTone, WordItem } from '../types/tarkeeb';

interface GroupPickerModalProps {
  selectedWords: WordItem[];
  editingGroup?: PhraseGroup;
  onConfirm: (payload: {
    wordIds: string[];
    labelArabic: string;
    labelEnglish: string;
    tone: RelationTone;
    level: number;
  }) => void;
  onCancel: () => void;
}

export function GroupPickerModal({
  selectedWords,
  editingGroup,
  onConfirm,
  onCancel,
}: GroupPickerModalProps) {
  const [level, setLevel] = useState<number>(editingGroup?.level ?? 0);
  const [tone, setTone] = useState<RelationTone>(editingGroup?.tone ?? 'teal');
  const [customArabic, setCustomArabic] = useState(editingGroup?.labelArabic ?? '');
  const [customEnglish, setCustomEnglish] = useState(editingGroup?.labelEnglish ?? '');

  const orderedIds = selectedWords.map((w) => w.id);

  const handlePresetClick = (preset: (typeof PHRASE_GROUP_PRESETS)[number]) => {
    onConfirm({
      wordIds: orderedIds,
      labelArabic: preset.labelArabic,
      labelEnglish: preset.labelEnglish,
      tone: preset.tone,
      level: editingGroup ? level : preset.defaultLevel,
    });
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ar = customArabic.trim();
    const en = customEnglish.trim();
    if (!ar && !en) return;
    onConfirm({
      wordIds: orderedIds,
      labelArabic: ar || en,
      labelEnglish: en || ar,
      tone,
      level,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#cfd9df] bg-[#ffffff] p-3.5 sm:p-5 shadow-2xl dark:border-[#24343e] dark:bg-[#11191f]"
      >
        <div className="mb-3.5 flex items-center justify-between">
          <h2 id="group-modal-title" className="text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
            {editingGroup ? 'Edit Phrase / Clause Bracket' : 'Group Words into Phrase or Clause'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close bracket modal"
            className="rounded-lg p-1 text-[#607482] hover:bg-[#edf2f4] hover:text-[#11191f] dark:hover:bg-[#1b2830] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selected Arabic Phrase Preview */}
        <div
          dir="rtl"
          className="mb-4 rounded-xl border border-[#dde4e8] bg-[#f8fafb] px-4 py-3 text-center dark:border-[#213039] dark:bg-[#0c1317]"
        >
          <div className="font-quran text-2xl text-[#11191f] dark:text-[#f0f5f8]">
            {selectedWords.map((w) => w.text).join(' ')}
          </div>
          <div dir="ltr" className="mt-1 text-[11px] text-[#607482] dark:text-[#7e95a3]">
            {selectedWords.length} words selected
          </div>
        </div>

        {/* Nesting Tier Selector */}
        <div className="mb-3.5">
          <div className="mb-1.5 text-xs font-medium text-[#3b4e5a] dark:text-[#a8bac6]">
            Nesting Layer
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { val: 0, label: 'L1 · Inner Phrase' },
              { val: 1, label: 'L2 · Clause' },
              { val: 2, label: 'L3 · Sentence' },
              ...(level > 2 || (editingGroup && editingGroup.level > 2)
                ? [
                    {
                      val: editingGroup && editingGroup.level > 2 ? editingGroup.level : level,
                      label: `L${(editingGroup && editingGroup.level > 2 ? editingGroup.level : level) + 1} · Outer Layer`,
                    },
                  ]
                : []),
            ].map((tier) => (
              <button
                key={tier.val}
                type="button"
                onClick={() => setLevel(tier.val)}
                className={`flex-1 min-w-[92px] rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  level === tier.val
                    ? 'border-teal-600/60 bg-teal-500/12 text-[#0f766e] dark:border-teal-400/55 dark:text-[#2dd4bf]'
                    : 'border-[#d6dfe4] bg-[#f8fafb] text-[#4e626f] dark:border-[#23323b] dark:bg-[#0e151a] dark:text-[#8ea3b0]'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>

        {/* Classical Presets */}
        <div className="mb-4 max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {PHRASE_GROUP_PRESETS.map((preset) => (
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

        {/* Custom Bracket Label */}
        <form
          onSubmit={handleCustomSubmit}
          className="border-t border-[#e2e9ed] pt-3.5 dark:border-[#1e2c34]"
        >
          <div className="mb-2 text-xs font-medium text-[#4a5e6b] dark:text-[#96aab7]">
            Or enter a custom bracket label
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              dir="rtl"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="عربي (مثل: خبر مقدم)"
              className="font-arabic-ui w-36 rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] px-2.5 py-1.5 text-sm text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0c1317] dark:text-[#eef3f6]"
            />
            <input
              type="text"
              value={customEnglish}
              onChange={(e) => setCustomEnglish(e.target.value)}
              placeholder="English label"
              className="min-w-0 flex-1 rounded-lg border border-[#d6dfe4] bg-[#f6f8f9] px-2.5 py-1.5 text-xs text-[#11191f] outline-none focus:border-teal-500 dark:border-[#253640] dark:bg-[#0c1317] dark:text-[#eef3f6]"
            />
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as RelationTone)}
              aria-label="Bracket color tone"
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
