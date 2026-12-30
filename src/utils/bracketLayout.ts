import { PhraseGroup } from '../types/tarkeeb';

export interface PositionedBracket {
  group: PhraseGroup;
  startIdx: number;
  endIdx: number;
  lane: number; // sub-row within the same level to prevent any overlap
}

export interface PackedBracketTier {
  level: number;
  displayLevel: number; // 1-based level number for UI labels (L1, L2, L3, ...)
  titleArabic: string;
  titleEnglish: string;
  laneCount: number;
  items: PositionedBracket[];
}

export function getTierMeta(level: number, totalLevels: number): {
  titleArabic: string;
  titleEnglish: string;
} {
  if (level <= 0) {
    return { titleArabic: 'مركبات', titleEnglish: 'Inner Phrase' };
  }
  if (level === 1) {
    return { titleArabic: 'جمل فرعية', titleEnglish: 'Clause' };
  }
  if (level === totalLevels - 1 || (level === 2 && totalLevels <= 3)) {
    return { titleArabic: 'جملة رئيسية', titleEnglish: 'Sentence' };
  }
  if (level === 2) {
    return { titleArabic: 'جملة / مركب أكبر', titleEnglish: 'Clause Layer 3' };
  }
  return { titleArabic: 'سياق أوسع', titleEnglish: `Outer Layer ${level + 1}` };
}

/**
 * Checks whether two inclusive index intervals overlap at all.
 */
function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

/**
 * Groups phrase brackets by their semantic level (0, 1, 2, 3, ...) and assigns
 * collision-free horizontal sub-lanes inside every tier so two brackets NEVER
 * overlap vertically or horizontally—even for crossing treebank clauses or
 * deep 4–6 layer sentences.
 */
export function packBracketTiers(
  groups: PhraseGroup[],
  wordIds: string[]
): PackedBracketTier[] {
  if (groups.length === 0 || wordIds.length === 0) return [];

  const indexByWordId = new Map<string, number>();
  wordIds.forEach((id, idx) => indexByWordId.set(id, idx));

  const byLevel = new Map<number, { group: PhraseGroup; startIdx: number; endIdx: number }[]>();

  for (const g of groups) {
    const indices = g.wordIds
      .map((id) => indexByWordId.get(id))
      .filter((i): i is number => i !== undefined)
      .sort((a, b) => a - b);
    if (indices.length === 0) continue;
    const startIdx = indices[0];
    const endIdx = indices[indices.length - 1];
    const level = Math.max(0, Math.floor(Number.isFinite(g.level) ? g.level : 0));
    const list = byLevel.get(level) || [];
    list.push({ group: g, startIdx, endIdx });
    byLevel.set(level, list);
  }

  const sortedLevels = Array.from(byLevel.keys()).sort((a, b) => a - b);
  const totalLevels = Math.max(3, sortedLevels.length > 0 ? sortedLevels[sortedLevels.length - 1] + 1 : 0);

  return sortedLevels.map((level) => {
    const rawItems = (byLevel.get(level) || []).sort((a, b) => {
      if (a.startIdx !== b.startIdx) return a.startIdx - b.startIdx;
      return b.endIdx - b.startIdx - (a.endIdx - a.startIdx);
    });

    // Greedy interval coloring into non-overlapping lanes
    const laneIntervals: { startIdx: number; endIdx: number }[][] = [];
    const positioned: PositionedBracket[] = [];

    for (const item of rawItems) {
      let assignedLane = -1;
      for (let laneIdx = 0; laneIdx < laneIntervals.length; laneIdx++) {
        const collides = laneIntervals[laneIdx].some((existing) =>
          intervalsOverlap(existing.startIdx, existing.endIdx, item.startIdx, item.endIdx)
        );
        if (!collides) {
          assignedLane = laneIdx;
          break;
        }
      }
      if (assignedLane === -1) {
        assignedLane = laneIntervals.length;
        laneIntervals.push([]);
      }
      laneIntervals[assignedLane].push({ startIdx: item.startIdx, endIdx: item.endIdx });
      positioned.push({
        group: item.group,
        startIdx: item.startIdx,
        endIdx: item.endIdx,
        lane: assignedLane,
      });
    }

    const meta = getTierMeta(level, totalLevels);

    return {
      level,
      displayLevel: level + 1,
      titleArabic: meta.titleArabic,
      titleEnglish: meta.titleEnglish,
      laneCount: Math.max(1, laneIntervals.length),
      items: positioned,
    };
  });
}

/**
 * Ensures any nested bracket list strictly satisfies containment ordering
 * (every strictly larger enclosing bracket has level >= inner.level + 1)
 * and promotes non-full-verse outer brackets cleanly toward the 3-level
 * Tarkeeb hierarchy (0 = Inner Phrase, 1 = Clause, 2 = Sentence) without
 * clamping genuine deep nesting (3, 4, 5+).
 */
export function normalizeBracketNestingLevels(
  groups: PhraseGroup[],
  wordIds: string[]
): PhraseGroup[] {
  if (groups.length === 0 || wordIds.length === 0) return groups;

  const indexByWordId = new Map<string, number>();
  wordIds.forEach((id, idx) => indexByWordId.set(id, idx));

  const enriched = groups.map((g, originalIdx) => {
    const indices = g.wordIds
      .map((id) => indexByWordId.get(id))
      .filter((i): i is number => i !== undefined)
      .sort((a, b) => a - b);
    const startIdx = indices.length > 0 ? indices[0] : -1;
    const endIdx = indices.length > 0 ? indices[indices.length - 1] : -1;
    const span = startIdx >= 0 && endIdx >= 0 ? endIdx - startIdx + 1 : 0;
    return { g, originalIdx, startIdx, endIdx, span, level: Math.max(0, Math.floor(g.level)) };
  });

  // Sort smallest span first so children get finalized before parents
  const bySpanAsc = [...enriched].sort((a, b) => {
    if (a.span !== b.span) return a.span - b.span;
    if (a.startIdx !== b.startIdx) return a.startIdx - b.startIdx;
    return a.level - b.level;
  });

  const minFullSpan = Math.max(2, wordIds.length);
  for (const cur of bySpanAsc) {
    if (cur.span <= 0) continue;
    let maxStrictChildLevel = -1;
    for (const other of bySpanAsc) {
      if (other.originalIdx === cur.originalIdx || other.span <= 0) continue;
      const strictlyContained =
        other.startIdx >= cur.startIdx &&
        other.endIdx <= cur.endIdx &&
        (other.startIdx > cur.startIdx || other.endIdx < cur.endIdx);
      if (strictlyContained && other.level > maxStrictChildLevel) {
        maxStrictChildLevel = other.level;
      }
    }
    if (maxStrictChildLevel >= 0 && cur.level <= maxStrictChildLevel) {
      cur.level = maxStrictChildLevel + 1;
    }
    // Keep sentence-spanning brackets at least on level 2 (Sentence tier) when lower tiers exist
    if (cur.span === minFullSpan && cur.level < 2 && enriched.length >= 2) {
      cur.level = Math.max(2, maxStrictChildLevel + 1);
    }
  }

  return enriched
    .sort((a, b) => a.originalIdx - b.originalIdx)
    .map((e) => (e.level === e.g.level ? e.g : { ...e.g, level: e.level }));
}
