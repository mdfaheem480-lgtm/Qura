import { useMemo } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { PhraseGroup, RelationTone, WordItem } from '../types/tarkeeb';
import { packBracketTiers } from '../utils/bracketLayout';

interface VerseGroupsBarProps {
  words: WordItem[];
  groups: PhraseGroup[];
  hoveredGroupId: string | null;
  cardWidthPx?: number;
  gapPx?: number;
  onHoverGroup: (groupId: string | null) => void;
  onEditGroup: (group: PhraseGroup) => void;
  onDeleteGroup: (groupId: string) => void;
  onSelectWord: (wordId: string) => void;
}

const BRACKET_STYLES: Record<RelationTone, { border: string; label: string; dot: string }> = {
  emerald: {
    border: 'border-emerald-600/70 dark:border-emerald-400/65',
    label: 'text-emerald-800 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  teal: {
    border: 'border-teal-600/70 dark:border-teal-400/65',
    label: 'text-teal-800 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
  amber: {
    border: 'border-amber-600/70 dark:border-amber-400/65',
    label: 'text-amber-800 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  sky: {
    border: 'border-sky-600/70 dark:border-sky-400/65',
    label: 'text-sky-800 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  violet: {
    border: 'border-purple-600/70 dark:border-purple-400/65',
    label: 'text-purple-800 dark:text-purple-300',
    dot: 'bg-purple-500',
  },
  rose: {
    border: 'border-rose-600/70 dark:border-rose-400/65',
    label: 'text-rose-800 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
};

const LANE_HEIGHT_PX = 44;

export function VerseGroupsBar({
  words,
  groups,
  hoveredGroupId,
  cardWidthPx,
  gapPx = 16,
  onHoverGroup,
  onEditGroup,
  onDeleteGroup,
  onSelectWord,
}: VerseGroupsBarProps) {
  const tiers = useMemo(
    () =>
      packBracketTiers(
        groups,
        words.map((w) => w.id)
      ),
    [groups, words]
  );

  if (tiers.length === 0 || words.length === 0) return null;

  const total = words.length;
  const aligned = typeof cardWidthPx === 'number' && cardWidthPx > 0;

  return (
    <div className="mb-3 w-full rounded-xl border border-[#dde4e8] bg-[#ffffff] px-3 py-2.5 dark:border-[#1f2c34] dark:bg-[#10181d]">
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-[#607482] dark:text-[#7e95a3]">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-medium text-[#2c3f4c] dark:text-[#b7c8d3] whitespace-nowrap">
            Nested Brackets
          </span>
          <span aria-hidden="true" className="text-[#889eab]">·</span>
          <span dir="rtl" className="font-arabic-ui text-xs text-[#2c3f4c] dark:text-[#b7c8d3]">
            المركبات والجمل
          </span>
          <span
            dir="ltr"
            className="shrink-0 font-mono-tabular rounded-md border border-teal-600/30 bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0f766e] dark:border-teal-400/30 dark:text-[#2dd4bf]"
          >
            {tiers.length} {tiers.length === 1 ? 'level' : 'levels'}
          </span>
        </div>
        <span className="whitespace-nowrap shrink-0">Tap or hover a bracket to spotlight its words</span>
      </div>

      <div className="w-full pt-0.5 pb-0.5">
        {/* RTL Word Reference Strip — 1:1 aligned directly above each WordCard when cardWidthPx is set */}
        <div
          dir="rtl"
          style={
            aligned
              ? {
                  gridTemplateColumns: `repeat(${total}, ${cardWidthPx}px)`,
                  columnGap: `${gapPx}px`,
                }
              : { gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`, columnGap: '4px' }
          }
          className="grid pb-2"
        >
          {words.map((w, idx) => {
            const hoveredGroup = groups.find((g) => g.id === hoveredGroupId);
            const isMember = hoveredGroup ? hoveredGroup.wordIds.includes(w.id) : false;
            const dimmed = hoveredGroup && !isMember;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWord(w.id)}
                title={`${idx + 1}. ${w.text}`}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-center transition-all cursor-pointer ${
                  isMember
                    ? 'bg-teal-500/15 text-[#0f766e] dark:text-[#2dd4bf]'
                    : dimmed
                      ? 'text-[#6c7f8c] opacity-35 dark:text-[#667c8a]'
                      : 'text-[#11191f] hover:bg-[#edf2f4] dark:text-[#eef3f6] dark:hover:bg-[#18242c]'
                }`}
              >
                <span className="font-mono-tabular text-[10px] leading-none text-[#788f9e] dark:text-[#6d8594]">
                  {idx + 1}
                </span>
                <span className="font-quran text-lg leading-snug">
                  {w.text}
                </span>
              </button>
            );
          })}
        </div>

        {/* Stacked Bracket Tiers (collision-free sub-lanes per tier) */}
        <div className="space-y-2">
          {tiers.map((tier) => (
            <div
              key={tier.level}
              className="rounded-lg border border-[#e6edf1]/80 bg-[#f9fbfc]/70 pt-1.5 pb-1 dark:border-[#1a2730] dark:bg-[#0c1318]/60"
            >
              <div className="mb-1.5 flex items-center justify-between px-2 text-[10px] text-[#6a7e8c] dark:text-[#78909e]">
                <span className="font-semibold tracking-wide text-[#425764] dark:text-[#9cb2c0]">
                  L{tier.displayLevel} · {tier.titleEnglish}
                </span>
                <span dir="rtl" className="font-arabic-ui text-[11px]">{tier.titleArabic}</span>
              </div>

              <div
                className="relative"
                style={{ height: `${tier.laneCount * LANE_HEIGHT_PX}px` }}
              >
                {tier.items.map(({ group, startIdx, endIdx, lane }) => {
                  // When 1:1 aligned, match exact column offsets including gaps so brackets hug exact WordCard edges!
                  const slotPitch = aligned ? cardWidthPx + gapPx : 0;
                  const rightPx = aligned ? startIdx * slotPitch : 0;
                  const widthPx = aligned
                    ? (endIdx - startIdx + 1) * cardWidthPx + (endIdx - startIdx) * gapPx
                    : 0;
                  const rightPct = (startIdx / total) * 100;
                  const widthPct = ((endIdx - startIdx + 1) / total) * 100;
                  const style = BRACKET_STYLES[group.tone] || BRACKET_STYLES.teal;
                  const isHovered = hoveredGroupId === group.id;
                  const isOtherHovered = hoveredGroupId !== null && !isHovered;

                  return (
                    <div
                      key={group.id}
                      style={
                        aligned
                          ? {
                              top: `${lane * LANE_HEIGHT_PX}px`,
                              right: `${rightPx}px`,
                              width: `${widthPx}px`,
                            }
                          : {
                              top: `${lane * LANE_HEIGHT_PX}px`,
                              right: `calc(${rightPct}% + 2px)`,
                              width: `calc(${widthPct}% - 4px)`,
                            }
                      }
                      onMouseEnter={() => onHoverGroup(group.id)}
                      onMouseLeave={() => onHoverGroup(null)}
                      onClick={() =>
                        onHoverGroup(hoveredGroupId === group.id ? null : group.id)
                      }
                      className={`group/bracket absolute flex flex-col items-center transition-opacity duration-150 ${
                        isOtherHovered ? 'opacity-30' : 'opacity-100'
                      }`}
                    >
                      {/* U-shaped Bracket Bar */}
                      <div
                        className={`h-2 w-full rounded-b-md border-x-[1.5px] border-b-[1.5px] sm:h-2.5 transition-colors ${style.border}`}
                      />
                      {/* Center Stem + Label */}
                      <div className={`h-1 w-[1.5px] sm:h-1.5 ${style.dot} opacity-65`} />
                      <div className="mt-0.5 flex max-w-full items-center gap-0.5 rounded px-0.5 text-[9px] sm:gap-1 sm:px-1 sm:text-[11px]">
                        <span
                          title={`${group.labelArabic} · ${group.labelEnglish}`}
                          className={`font-arabic-ui truncate text-[11px] sm:text-[13px] font-semibold leading-tight ${style.label}`}
                        >
                          {group.labelArabic}
                        </span>
                        <span className="hidden truncate text-[#5d717f] sm:inline dark:text-[#889eab]">
                          · {group.labelEnglish}
                        </span>
                        <span
                          className={`ml-0.5 shrink-0 items-center gap-0.5 transition-opacity ${
                            isHovered
                              ? 'inline-flex opacity-100'
                              : 'hidden opacity-0 group-hover/bracket:opacity-100 sm:inline-flex'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditGroup(group);
                            }}
                            title="Edit bracket"
                            aria-label={`Edit ${group.labelEnglish}`}
                            className="rounded p-0.5 text-[#5b6e7c] hover:bg-[#edf2f4] hover:text-[#11191f] dark:text-[#849aa8] dark:hover:bg-[#1b2830] dark:hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-2.5 w-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteGroup(group.id);
                            }}
                            title="Delete bracket"
                            aria-label={`Delete ${group.labelEnglish}`}
                            className="rounded p-0.5 text-[#5b6e7c] hover:bg-rose-50 hover:text-rose-600 dark:text-[#849aa8] dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
