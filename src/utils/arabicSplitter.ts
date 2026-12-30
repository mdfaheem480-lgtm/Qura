import { Morpheme } from '../types/tarkeeb';

// Combining diacritical marks & Quranic pause/tajweed annotations that belong to the preceding base letter
const COMBINING_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

/**
 * Splits a diacritized Arabic word into letter clusters so harakat/tashkeel stay bound to their base letter.
 */
export function splitArabicClusters(word: string): string[] {
  const clusters: string[] = [];
  for (const ch of Array.from(word)) {
    if (COMBINING_REGEX.test(ch) && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

/**
 * Builds Morpheme objects from a list of Arabic text slices while preserving existing annotations when possible.
 */
export function buildMorphemesFromSlices(
  slices: string[],
  existing?: Morpheme[]
): Morpheme[] {
  return slices
    .map((s) => s.trim())
    .filter(Boolean)
    .map((text, idx) => {
      const prev = existing?.[idx];
      if (prev && prev.text === text) {
        return prev;
      }
      return {
        id: `m-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        pos: null,
      };
    });
}

/**
 * Suggests clean clitic split indices (in cluster coordinates) for common Arabic prefixes/suffixes
 * such as وَ, فَ, بِ, لِ, سَ and attached pronouns هُمْ, كُمْ, نَا, هَا, هُ.
 */
export function suggestCliticSplits(word: string): { label: string; slices: string[] }[] {
  const clusters = splitArabicClusters(word);
  if (clusters.length < 2) return [];

  const stripMarks = (c: string) => c.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
  const baseLetters = clusters.map(stripMarks);
  const suggestions: { label: string; slices: string[] }[] = [];

  const first = baseLetters[0];
  const hasPrefix = ['و', 'ف', 'ب', 'ل', 'ك', 'س', 'أ'].includes(first) && clusters.length >= 3;

  const lastTwo = baseLetters.slice(-2).join('');
  const lastOne = baseLetters[baseLetters.length - 1];
  const hasTwoLetterSuffix = ['هم', 'كم', 'نا', 'ها', 'هن', 'كن', 'ني'].includes(lastTwo) && clusters.length >= 4;
  const hasOneLetterSuffix = ['ه', 'ك', 'ي'].includes(lastOne) && clusters.length >= 3;

  if (hasPrefix) {
    suggestions.push({
      label: `Split prefix (${clusters[0]} + ...)`,
      slices: [clusters[0], clusters.slice(1).join('')],
    });
  }

  if (hasTwoLetterSuffix) {
    const suffix = clusters.slice(-2).join('');
    suggestions.push({
      label: `Split pronoun (... + ${suffix})`,
      slices: [clusters.slice(0, -2).join(''), suffix],
    });
  } else if (hasOneLetterSuffix) {
    const suffix = clusters[clusters.length - 1];
    suggestions.push({
      label: `Split pronoun (... + ${suffix})`,
      slices: [clusters.slice(0, -1).join(''), suffix],
    });
  }

  if (hasPrefix && hasTwoLetterSuffix && clusters.length >= 5) {
    const suffix = clusters.slice(-2).join('');
    suggestions.push({
      label: `Split prefix & pronoun (${clusters[0]} + ... + ${suffix})`,
      slices: [clusters[0], clusters.slice(1, -2).join(''), suffix],
    });
  } else if (hasPrefix && hasOneLetterSuffix && clusters.length >= 4) {
    const suffix = clusters[clusters.length - 1];
    suggestions.push({
      label: `Split prefix & pronoun (${clusters[0]} + ... + ${suffix})`,
      slices: [clusters[0], clusters.slice(1, -1).join(''), suffix],
    });
  }

  return suggestions;
}
