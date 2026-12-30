import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { SURAHS } from '../data/surahs';
import {
  getVerseSyntaxTrees,
  convertSyntaxTreesToCanvasAnnotations,
} from './corpusSyntaxTree';
import {
  packBracketTiers,
  normalizeBracketNestingLevels,
  getTierMeta,
} from '../utils/bracketLayout';
import type { PhraseGroup, VerseBlockData } from '../types/tarkeeb';

// Stub fetch in Node to serve bundled treebank datasets directly from public/data/
const originalFetch = globalThis.fetch;
let leedsTextCache: string | null = null;
let noorTextCache: string | null = null;

async function installLocalDataFetch() {
  if (!leedsTextCache) {
    leedsTextCache = await fs.readFile(path.resolve('public/data/leeds-syntax.txt'), 'utf8');
  }
  if (!noorTextCache) {
    noorTextCache = await fs.readFile(path.resolve('public/data/noorbayan-10-58.txt'), 'utf8');
  }

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('leeds-syntax.txt')) {
      return new Response(leedsTextCache!, { status: 200 });
    }
    if (url.includes('noorbayan-10-58.txt')) {
      return new Response(noorTextCache!, { status: 200 });
    }
    throw new Error(`Unexpected network fetch in unit test: ${url}`);
  }) as typeof fetch;
}

function makeFakeVerse(verseKey: string, wordCount: number): VerseBlockData {
  const [s, a] = verseKey.split(':').map(Number);
  return {
    id: `v-${verseKey}`,
    verseKey,
    surahNumber: s,
    ayahNumber: a,
    fullText: Array.from({ length: wordCount }, (_, i) => `كلمة${i + 1}`).join(' '),
    words: Array.from({ length: wordCount }, (_, i) => ({
      id: `w-${verseKey}-${i + 1}`,
      position: i + 1,
      text: `كلمة${i + 1}`,
      pos: null,
      posList: [],
      irab: null,
      tags: [],
      notes: '',
    })),
    links: [],
    groups: [],
    collapsed: false,
  };
}

function countMaxWordPosition(graphs: Awaited<ReturnType<typeof getVerseSyntaxTrees>>): number {
  let maxPos = 0;
  for (const g of graphs) {
    for (const wg of g.wordGroups) {
      if (wg.kind === 'token' && wg.wordPosition && (!wg.ayah || `${wg.surah}:${wg.ayah}` === g.verseKey)) {
        if (wg.wordPosition > maxPos) maxPos = wg.wordPosition;
      }
    }
  }
  return maxPos;
}

describe('bracketLayout pure helpers', () => {
  it('getTierMeta returns distinct bilingual labels for L1, L2, L3, and deeper layers', () => {
    assert.match(getTierMeta(0, 3).titleEnglish, /Inner Phrase/i);
    assert.match(getTierMeta(1, 3).titleEnglish, /Clause/i);
    assert.match(getTierMeta(2, 3).titleEnglish, /Sentence/i);
    assert.match(getTierMeta(3, 5).titleEnglish, /Outer Layer/i);
  });

  it('packBracketTiers places overlapping brackets in separate collision-free lanes', () => {
    const wordIds = ['w1', 'w2', 'w3', 'w4', 'w5'];
    const groups: PhraseGroup[] = [
      { id: 'a', wordIds: ['w1', 'w2', 'w3'], labelArabic: 'أ', labelEnglish: 'A', tone: 'teal', level: 0 },
      { id: 'b', wordIds: ['w2', 'w3', 'w4'], labelArabic: 'ب', labelEnglish: 'B', tone: 'sky', level: 0 },
      { id: 'c', wordIds: ['w4', 'w5'], labelArabic: 'ج', labelEnglish: 'C', tone: 'amber', level: 0 },
    ];
    const tiers = packBracketTiers(groups, wordIds);
    assert.equal(tiers.length, 1);
    assert.ok(tiers[0].laneCount >= 2, 'Overlapping spans must be assigned separate lanes');

    for (const item of tiers[0].items) {
      for (const other of tiers[0].items) {
        if (item.group.id === other.group.id || item.lane !== other.lane) continue;
        const overlaps = item.startIdx <= other.endIdx && other.startIdx <= item.endIdx;
        assert.equal(overlaps, false, `Brackets ${item.group.id} and ${other.group.id} overlap on lane ${item.lane}`);
      }
    }
  });

  it('normalizeBracketNestingLevels preserves deep levels (>= 3) and enforces strict containment', () => {
    const wordIds = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'];
    const groups: PhraseGroup[] = [
      { id: 'p0', wordIds: ['w1', 'w2'], labelArabic: 'ج', labelEnglish: 'PP', tone: 'rose', level: 0 },
      { id: 'p1', wordIds: ['w1', 'w2', 'w3'], labelArabic: 'ج', labelEnglish: 'SC', tone: 'violet', level: 0 },
      { id: 'p2', wordIds: ['w1', 'w2', 'w3', 'w4'], labelArabic: 'ج', labelEnglish: 'VS', tone: 'amber', level: 0 },
      { id: 'p3', wordIds: ['w1', 'w2', 'w3', 'w4', 'w5'], labelArabic: 'ج', labelEnglish: 'NS', tone: 'sky', level: 0 },
      { id: 'p4', wordIds: wordIds, labelArabic: 'ج', labelEnglish: 'S', tone: 'emerald', level: 2 },
    ];
    const out = normalizeBracketNestingLevels(groups, wordIds);
    const byId = new Map(out.map((g) => [g.id, g.level]));
    assert.ok(byId.get('p1')! > byId.get('p0')!);
    assert.ok(byId.get('p2')! > byId.get('p1')!);
    assert.ok(byId.get('p3')! > byId.get('p2')!);
    assert.ok(byId.get('p4')! > byId.get('p3')!);
    assert.ok(byId.get('p4')! >= 4, 'Deep root level must NOT be clamped to 2');
  });
});

describe('Whole-Quran nested bracket integrity', () => {
  it('verifies all bundled Leeds (1-9, 59-114) and NoorBayan (10-58) verses', async () => {
    await installLocalDataFetch();
    try {
      const dummyCorpus = {
        surahNumber: 1,
        ayahNumber: 1,
        verseKey: '1:1',
        sourceLabel: 'test',
        words: [],
        detectedLinks: [],
        detectedGroups: [],
      };

      let totalVersesChecked = 0;
      let versesWith3PlusWords = 0;
      let versesWith3PlusLevels = 0;
      let overlapErrors = 0;
      let reversedSpanErrors = 0;
      let containmentErrors = 0;
      let deepVerseCount = 0;
      const missing3LevelSamples: string[] = [];

      // Collect verse keys present in either treebank file
      const leedsKeys = new Set<string>();
      for (const line of leedsTextCache!.split(/\r?\n/)) {
        const m = line.match(/\((\d+):(\d+):/);
        if (m) leedsKeys.add(`${m[1]}:${m[2]}`);
      }
      const noorKeys = new Set<string>();
      for (const line of noorTextCache!.split(/\r?\n/)) {
        const m = line.match(/^(\d+):(\d+)\t/);
        if (m) noorKeys.add(`${m[1]}:${m[2]}`);
      }

      for (const surah of SURAHS) {
        for (let ayah = 1; ayah <= surah.versesCount; ayah++) {
          const vk = `${surah.number}:${ayah}`;
          if (!leedsKeys.has(vk) && !noorKeys.has(vk)) continue;

          totalVersesChecked++;
          const graphs = await getVerseSyntaxTrees(surah.number, ayah, {
            ...dummyCorpus,
            surahNumber: surah.number,
            ayahNumber: ayah,
            verseKey: vk,
          });
          const wordCount = Math.max(1, countMaxWordPosition(graphs));
          const verse = makeFakeVerse(vk, wordCount);
          const { groups } = convertSyntaxTreesToCanvasAnnotations(verse, graphs);

          // Check reversed spans & lane packing collisions
          const wordIds = verse.words.map((w) => w.id);
          const idxById = new Map(wordIds.map((id, i) => [id, i]));
          const tiers = packBracketTiers(groups, wordIds);

          for (const tier of tiers) {
            for (const item of tier.items) {
              if (item.endIdx < item.startIdx) reversedSpanErrors++;
              for (const other of tier.items) {
                if (item.group.id === other.group.id || item.lane !== other.lane) continue;
                if (item.startIdx <= other.endIdx && other.startIdx <= item.endIdx) {
                  overlapErrors++;
                }
              }
            }
          }

          // Check strict containment level ordering
          for (const inner of groups) {
            const i0 = idxById.get(inner.wordIds[0]) ?? 0;
            const i1 = idxById.get(inner.wordIds[inner.wordIds.length - 1]) ?? 0;
            for (const outer of groups) {
              if (outer.id === inner.id) continue;
              const o0 = idxById.get(outer.wordIds[0]) ?? 0;
              const o1 = idxById.get(outer.wordIds[outer.wordIds.length - 1]) ?? 0;
              const strictlyContains = o0 <= i0 && o1 >= i1 && (o0 < i0 || o1 > i1);
              if (strictlyContains && outer.level <= inner.level) {
                containmentErrors++;
              }
            }
          }

          const distinctLevels = new Set(groups.map((g) => g.level));
          if (distinctLevels.size >= 4) deepVerseCount++;

          if (wordCount >= 3) {
            versesWith3PlusWords++;
            if (distinctLevels.size >= 3) {
              versesWith3PlusLevels++;
            } else if (missing3LevelSamples.length < 25) {
              missing3LevelSamples.push(
                `${vk} (w=${wordCount}, lvls=[${[...distinctLevels].sort().join(',')}], groups=${groups.length})`
              );
            }
          }
        }
      }

      console.log(
        JSON.stringify(
          {
            totalVersesChecked,
            versesWith3PlusWords,
            versesWith3PlusLevels,
            threeLevelCoveragePct: Number(
              ((versesWith3PlusLevels / Math.max(1, versesWith3PlusWords)) * 100).toFixed(2)
            ),
            deepVerseCount,
            reversedSpanErrors,
            overlapErrors,
            containmentErrors,
            missing3LevelSamples,
          },
          null,
          2
        )
      );

      assert.equal(totalVersesChecked, 6198, 'Should audit all 6,198 treebank verses');
      assert.equal(reversedSpanErrors, 0, 'Zero reversed bracket spans allowed');
      assert.equal(overlapErrors, 0, 'Zero same-lane bracket overlaps allowed');
      assert.equal(containmentErrors, 0, 'Zero strict-containment inversions allowed');
      assert.ok(
        versesWith3PlusLevels / versesWith3PlusWords >= 0.99,
        `Expected >=99% of 3+-word verses to emit 3+ levels, got ${versesWith3PlusLevels}/${versesWith3PlusWords}`
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
