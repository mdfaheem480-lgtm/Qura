import {
  PartOfSpeech,
  PhraseGroup,
  RelationTone,
  SyntaxLink,
  VerseBlockData,
} from '../types/tarkeeb';
import {
  CorpusVerseAnalysis,
  getVerseCorpusAnalysis,
} from './corpusMorphology';
import { normalizeBracketNestingLevels } from '../utils/bracketLayout';

const LEEDS_LOCAL_PATH = 'data/leeds-syntax.txt';
const LEEDS_REMOTE_URL =
  'https://cdn.jsdelivr.net/gh/kaisdukes/quranic-corpus-api@main/src/main/resources/data/syntax.txt';
const NOORBAYAN_LOCAL_PATH = 'data/noorbayan-10-58.txt';

const SYNTAX_IDB_NAME = 'tarkeeb_corpus_syntax_db_v2';
const SYNTAX_IDB_STORE = 'datasets';
const LEEDS_IDB_KEY = 'leeds-syntax-v1';

export type SyntaxLoadStatus =
  | 'checking-cache'
  | 'downloading'
  | 'loading-noorbayan'
  | 'indexing'
  | 'ready';

export type TreeWordKind = 'token' | 'reference' | 'elided';

export interface TreeSegmentNode {
  nodeNum: number; // 1-based node ID (n1, n2, ...)
  wordGroupIndex: number;
  text: string;
  pos: PartOfSpeech;
  posShortTag: string; // e.g. "P", "N", "V", "PN", "ADJ", "PRON", "REL", "CONJ"
  roleArabic: string;
  roleEnglish: string;
  isElided?: boolean;
  isReference?: boolean;
}

export interface TreeWordGroup {
  index: number;
  kind: TreeWordKind;
  location?: string; // e.g. "1:1:1"
  surah?: number;
  ayah?: number;
  wordPosition?: number; // 1-based word position in its verse
  fullText: string;
  elidedTag?: string; // e.g. "V", "N", "PRON", "DEM"
  elidedValue?: string; // e.g. "*", "هُوَ", "(نحْنُ)"
  startNode: number;
  endNode: number;
  segments: TreeSegmentNode[];
}

export type PhraseCode = 'S' | 'NS' | 'VS' | 'CS' | 'PP' | 'SC';

export interface TreePhraseNode {
  nodeNum: number;
  code: PhraseCode;
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  startNode: number;
  endNode: number;
  depth: number;
}

export interface TreeDependencyEdge {
  id: string;
  tag: string;
  dependentNode: number; // child / modifier (arc start)
  headNode: number; // parent / governed head (arc end / arrow target)
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
}

export interface SyntaxTreeGraph {
  id: string;
  graphIndex: number;
  totalGraphs: number;
  verseKey: string;
  source: 'official-treebank' | 'noorbayan-treebank' | 'morphology-derived';
  sentenceType?: {
    code: 'NS' | 'VS' | 'CS' | 'S';
    arabic: string;
    english: string;
    tone: RelationTone;
  };
  wordGroups: TreeWordGroup[];
  segmentNodes: TreeSegmentNode[];
  phrases: TreePhraseNode[];
  edges: TreeDependencyEdge[];
}

export const PHRASE_META: Record<
  PhraseCode,
  { arabic: string; english: string; tone: RelationTone }
> = {
  PP: { arabic: 'جار ومجرور', english: 'Prepositional Phrase', tone: 'sky' },
  VS: { arabic: 'جملة فعلية', english: 'Verbal Sentence', tone: 'amber' },
  NS: { arabic: 'جملة اسمية', english: 'Nominal Sentence', tone: 'emerald' },
  CS: { arabic: 'جملة شرطية', english: 'Conditional Sentence', tone: 'violet' },
  SC: { arabic: 'جملة فرعية', english: 'Subordinate Clause', tone: 'violet' },
  S: { arabic: 'جملة', english: 'Sentence', tone: 'teal' },
};

export const DEPENDENCY_META: Record<
  string,
  { arabic: string; english: string; tone: RelationTone }
> = {
  adj: { arabic: 'صفة', english: 'Adjective', tone: 'teal' },
  amd: { arabic: 'استدراك', english: 'Amendment', tone: 'rose' },
  ans: { arabic: 'جواب', english: 'Answer', tone: 'violet' },
  app: { arabic: 'بدل', english: 'Apposition (Badal)', tone: 'teal' },
  avr: { arabic: 'ردع', english: 'Aversion', tone: 'rose' },
  caus: { arabic: 'سببية', english: 'Cause', tone: 'violet' },
  cert: { arabic: 'تحقيق', english: 'Certainty', tone: 'emerald' },
  circ: { arabic: 'حال', english: 'Circumstantial (Hal)', tone: 'rose' },
  cog: { arabic: 'مفعول مطلق', english: 'Cognate Accusative', tone: 'amber' },
  com: { arabic: 'مفعول معه', english: 'Comitative Object', tone: 'amber' },
  cond: { arabic: 'شرط', english: 'Condition', tone: 'violet' },
  conj: { arabic: 'معطوف', english: 'Conjunction', tone: 'rose' },
  cpnd: { arabic: 'مركب', english: 'Compound', tone: 'emerald' },
  emph: { arabic: 'توكيد', english: 'Emphasis', tone: 'emerald' },
  eq: { arabic: 'تسوية', english: 'Equalization', tone: 'sky' },
  exh: { arabic: 'تحضيض', english: 'Exhortation', tone: 'violet' },
  exl: { arabic: 'تفصيل', english: 'Explanation', tone: 'sky' },
  exp: { arabic: 'مستثنى', english: 'Exception', tone: 'rose' },
  fut: { arabic: 'استقبال', english: 'Future', tone: 'violet' },
  gen: { arabic: 'مجرور', english: 'Genitive', tone: 'sky' },
  impv: { arabic: 'أمر', english: 'Imperative', tone: 'amber' },
  imrs: { arabic: 'جواب أمر', english: 'Imperative Result', tone: 'violet' },
  inc: { arabic: 'ابتداء', english: 'Inceptive', tone: 'emerald' },
  int: { arabic: 'تفسير', english: 'Interpretation', tone: 'teal' },
  intg: { arabic: 'استفهام', english: 'Interrogative', tone: 'violet' },
  link: { arabic: 'متعلق', english: 'Attachment (Muta’alliq)', tone: 'sky' },
  neg: { arabic: 'نفي', english: 'Negation', tone: 'rose' },
  obj: { arabic: 'مفعول به', english: 'Direct Object', tone: 'amber' },
  pass: { arabic: 'نائب فاعل', english: 'Passive Subject', tone: 'amber' },
  poss: { arabic: 'مضاف إليه', english: 'Possessive (Idafah)', tone: 'emerald' },
  pred: { arabic: 'خبر', english: 'Predicate (Khabar)', tone: 'emerald' },
  predx: { arabic: 'خبر', english: 'Special Predicate', tone: 'emerald' },
  prev: { arabic: 'كافّ', english: 'Preventive', tone: 'rose' },
  pro: { arabic: 'نهي', english: 'Prohibition', tone: 'rose' },
  prp: { arabic: 'مفعول لأجله', english: 'Purpose', tone: 'amber' },
  res: { arabic: 'حصر', english: 'Restriction', tone: 'rose' },
  ret: { arabic: 'إضراب', english: 'Retraction', tone: 'rose' },
  rslt: { arabic: 'جواب شرط', english: 'Conditional Result', tone: 'violet' },
  spec: { arabic: 'تمييز', english: 'Specification (Tamyiz)', tone: 'teal' },
  state: { arabic: 'بيان', english: 'Clarification (Bayan)', tone: 'teal' },
  sub: { arabic: 'صلة', english: 'Subordinate / Silah', tone: 'violet' },
  subj: { arabic: 'فاعل', english: 'Subject (Fa’il)', tone: 'amber' },
  subjx: { arabic: 'اسم', english: 'Special Subject', tone: 'emerald' },
  sup: { arabic: 'زائد', english: 'Supplemental', tone: 'sky' },
  sur: { arabic: 'فجاءة', english: 'Surprise', tone: 'rose' },
  voc: { arabic: 'منادى', english: 'Vocative', tone: 'amber' },
};

// Official NoorBayan/Quranic RelLabels.csv mapping for special governors (إن وأخواتها، كان وأخواتها، كاد، لا النافية للجنس)
const NOOR_SPECIAL_GOVERNORS: Record<string, { ar: string; en: string; tone: RelationTone }> = {
  in: { ar: 'إن', en: 'Inna', tone: 'emerald' },
  en: { ar: 'إن', en: 'Inna', tone: 'emerald' },
  an: { ar: 'أن', en: 'Anna', tone: 'emerald' },
  "'n": { ar: 'أن', en: 'Anna', tone: 'emerald' },
  yin: { ar: 'أن', en: 'Anna', tone: 'emerald' },
  "ka'ana": { ar: 'كأن', en: "Ka'anna", tone: 'emerald' },
  lakin: { ar: 'لكن', en: 'Lakinna', tone: 'emerald' },
  lakun: { ar: 'لكن', en: 'Lakinna', tone: 'emerald' },
  layt: { ar: 'ليت', en: 'Layta', tone: 'emerald' },
  lel: { ar: 'لعل', en: "La'alla", tone: 'emerald' },
  la: { ar: 'لا', en: 'La', tone: 'rose' },
  kan: { ar: 'كان', en: 'Kana', tone: 'teal' },
  kant: { ar: 'كانت', en: 'Kana', tone: 'teal' },
  kon: { ar: 'كون', en: 'Kana', tone: 'teal' },
  ykon: { ar: 'يكون', en: 'Kana', tone: 'teal' },
  tkon: { ar: 'تكون', en: 'Kana', tone: 'teal' },
  akon: { ar: 'أكون', en: 'Kana', tone: 'teal' },
  nkon: { ar: 'نكون', en: 'Kana', tone: 'teal' },
  ykn: { ar: 'يكن', en: 'Kana', tone: 'teal' },
  tkn: { ar: 'تكن', en: 'Kana', tone: 'teal' },
  tknm: { ar: 'تكن', en: 'Kana', tone: 'teal' },
  akn: { ar: 'أكن', en: 'Kana', tone: 'teal' },
  nkn: { ar: 'نكن', en: 'Kana', tone: 'teal' },
  kn: { ar: 'كن', en: 'Kana', tone: 'teal' },
  yk: { ar: 'يك', en: 'Kana', tone: 'teal' },
  tk: { ar: 'تك', en: 'Kana', tone: 'teal' },
  nko: { ar: 'نك', en: 'Kana', tone: 'teal' },
  ka: { ar: 'ك', en: 'Kana', tone: 'teal' },
  lays: { ar: 'ليس', en: 'Laysa', tone: 'teal' },
  layst: { ar: 'ليست', en: 'Laysa', tone: 'teal' },
  las: { ar: 'لس', en: 'Laysa', tone: 'teal' },
  asbah: { ar: 'أصبح', en: 'Asbaha', tone: 'teal' },
  asbaht: { ar: 'أصبحت', en: 'Asbaha', tone: 'teal' },
  ysbah: { ar: 'يصبح', en: 'Asbaha', tone: 'teal' },
  tusbih: { ar: 'تصبح', en: 'Asbaha', tone: 'teal' },
  zala: { ar: 'ظل', en: 'Zalla', tone: 'teal' },
  yazal: { ar: 'يزال', en: 'Yazalu', tone: 'teal' },
  barah: { ar: 'برح', en: 'Bariha', tone: 'teal' },
  dam: { ar: 'دام', en: 'Dama', tone: 'teal' },
  dm: { ar: 'دم', en: 'Dama', tone: 'teal' },
  "tafta'": { ar: 'تفتأ', en: "Tafta'u", tone: 'teal' },
  ma: { ar: 'ما', en: 'Ma', tone: 'teal' },
  kad: { ar: 'كاد', en: 'Kada', tone: 'amber' },
  akad: { ar: 'أكاد', en: 'Kada', tone: 'amber' },
  ykad: { ar: 'يكاد', en: 'Kada', tone: 'amber' },
  tkad: { ar: 'تكاد', en: 'Kada', tone: 'amber' },
  easaa: { ar: 'عسى', en: 'Asa', tone: 'amber' },
};

function resolveAccusativeParticleMeta(rawStem: string): { ar: string; en: string } {
  const clean = stripDiacritics(rawStem).replace(/^[ءئ]/, 'أ');
  if (clean.includes('كأن') || clean.includes('كان')) return { ar: 'كأن', en: "Ka'anna" };
  if (clean.includes('لعل')) return { ar: 'لعل', en: "La'alla" };
  if (clean.includes('لكن')) return { ar: 'لكن', en: 'Lakinna' };
  if (clean.includes('ليت')) return { ar: 'ليت', en: 'Layta' };
  if (clean.includes('إن')) return { ar: 'إن', en: 'Inna' };
  if (clean.includes('أن')) return { ar: 'أن', en: 'Anna' };
  return { ar: clean || 'إن', en: clean ? `"${clean}"` : 'Inna' };
}

function normalizeNoorArabicLabel(rawAr: string): string {
  return rawAr
    .trim()
    .replace(/^إسم(?=\s|$)/, 'اسم')
    .replace(/^أسم(?=\s|$)/, 'اسم')
    .replace(/مستثني/g, 'مستثنى')
    .replace(/^اضراب$/, 'إضراب')
    .replace(/^اكون$/, 'أكون');
}

function resolveNoorBayanDependencyMeta(
  rawTag: string,
  rawAr: string
): { tag: string; labelArabic: string; labelEnglish: string; tone: RelationTone } {
  const trimmedTag = rawTag.trim();
  const specialMatch = trimmedTag.match(/^(subj|pred)\s*<<\s*([^>]+?)\s*>>$/i);
  if (specialMatch) {
    const kind = specialMatch[1].toLowerCase() === 'subj' ? 'subjx' : 'predx';
    const govKey = specialMatch[2].trim().toLowerCase();
    const gov = NOOR_SPECIAL_GOVERNORS[govKey];
    const cleanAr = normalizeNoorArabicLabel(rawAr);
    if (gov) {
      return {
        tag: kind,
        labelArabic: cleanAr || `${kind === 'subjx' ? 'اسم' : 'خبر'} ${gov.ar}`,
        labelEnglish: `${kind === 'subjx' ? 'Ism' : 'Khabar'} ${gov.en}`,
        tone: gov.tone,
      };
    }
    return {
      tag: kind,
      labelArabic: cleanAr || (kind === 'subjx' ? 'اسم' : 'خبر'),
      labelEnglish: `${kind === 'subjx' ? 'Ism' : 'Khabar'} (${specialMatch[2].trim()})`,
      tone: 'emerald',
    };
  }

  const normTag = trimmedTag.toLowerCase().split(/\s+/)[0];
  const base = DEPENDENCY_META[normTag];
  const cleanAr = normalizeNoorArabicLabel(rawAr);
  if (base) {
    return {
      tag: normTag,
      labelArabic: cleanAr || base.arabic,
      labelEnglish: base.english,
      tone: base.tone,
    };
  }
  return {
    tag: normTag,
    labelArabic: cleanAr || trimmedTag,
    labelEnglish: trimmedTag,
    tone: 'teal',
  };
}

// --- Caches ---
let leedsIndexMap: Map<string, string[]> | null = null;
let inflightLeedsLoad: Promise<Map<string, string[]>> | null = null;

interface NoorBayanRow {
  idx: number;
  wordPos: number; // 0 for elided
  text: string;
  prefix: string;
  prefixPos: string;
  stem: string;
  stemPos: string;
  suffix: string;
  suffixPos: string;
  relTag: string;
  relAr: string;
  headRef: string; // numeric string index in verse, or "ext:..."
}

let noorIndexMap: Map<string, NoorBayanRow[]> | null = null;
let inflightNoorLoad: Promise<Map<string, NoorBayanRow[]>> | null = null;

const parsedTreeCache = new Map<string, SyntaxTreeGraph[]>();

// --- IndexedDB helpers for Leeds syntax.txt ---
function openSyntaxDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SYNTAX_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SYNTAX_IDB_STORE)) {
          db.createObjectStore(SYNTAX_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCachedText(key: string): Promise<string | null> {
  const db = await openSyntaxDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SYNTAX_IDB_STORE, 'readonly');
      const req = tx.objectStore(SYNTAX_IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeCachedText(key: string, text: string): Promise<void> {
  const db = await openSyntaxDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SYNTAX_IDB_STORE, 'readwrite');
      tx.objectStore(SYNTAX_IDB_STORE).put(text, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// --- Load Leeds Official syntax.txt (Surahs 1–9 & 59–114) ---
function buildLeedsIndex(rawText: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const blocks = rawText.split(/\r?\ngo\r?\n/);

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i].trim();
    if (!block) continue;
    const verseKeys = new Set<string>();
    const regex = /=\s*word\((\d+:\d+):\d+\)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(block)) !== null) {
      verseKeys.add(m[1]);
    }
    for (const key of verseKeys) {
      const existing = map.get(key);
      if (existing) existing.push(block);
      else map.set(key, [block]);
    }
  }
  return map;
}

async function fetchLocalAssetText(relativePath: string): Promise<string | null> {
  const candidates = [
    `./${relativePath}`,
    `/${relativePath}`,
  ];
  try {
    if (typeof window !== 'undefined' && window.location?.href) {
      const resolved = new URL(relativePath, window.location.href).toString();
      if (!candidates.includes(resolved)) {
        candidates.unshift(resolved);
      }
    }
  } catch {
    // ignore URL resolution error
  }

  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const text = await res.text();
      // Guard against SPA HTML fallback returning index.html
      if (text && text.length > 5000 && !text.trimStart().startsWith('<!')) {
        return text;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function ensureLeedsLoaded(
  onStatus?: (status: SyntaxLoadStatus) => void
): Promise<Map<string, string[]>> {
  if (leedsIndexMap) {
    onStatus?.('ready');
    return leedsIndexMap;
  }
  if (inflightLeedsLoad) return inflightLeedsLoad;

  inflightLeedsLoad = (async () => {
    onStatus?.('checking-cache');
    // 1. Prefer bundled offline plain-text asset (works 100% offline in Android APK & Web)
    let rawText = await fetchLocalAssetText(LEEDS_LOCAL_PATH);

    // 2. Fallback to IndexedDB cache
    if (!rawText) {
      rawText = await readCachedText(LEEDS_IDB_KEY);
    }

    // 3. Fallback to jsDelivr CDN
    if (!rawText) {
      onStatus?.('downloading');
      const res = await fetch(LEEDS_REMOTE_URL);
      if (!res.ok) {
        throw new Error(`Could not download Quranic Arabic Corpus Treebank (HTTP ${res.status})`);
      }
      rawText = await res.text();
      if (!rawText || rawText.length < 50000) {
        throw new Error('Downloaded Leeds treebank file appears incomplete');
      }
      void writeCachedText(LEEDS_IDB_KEY, rawText);
    }

    onStatus?.('indexing');
    const idx = buildLeedsIndex(rawText);
    leedsIndexMap = idx;
    onStatus?.('ready');
    return idx;
  })();

  try {
    return await inflightLeedsLoad;
  } finally {
    inflightLeedsLoad = null;
  }
}

// --- Load Bundled NoorBayan EQTB (Surahs 10–58, plain UTF-8 .txt — 100% offline in APK & Web) ---
function buildNoorBayanIndex(tsvText: string): Map<string, NoorBayanRow[]> {
  const map = new Map<string, NoorBayanRow[]>();
  const lines = tsvText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 13) continue;
    const key = cols[0].trim();
    const row: NoorBayanRow = {
      idx: Number(cols[1]),
      wordPos: Number(cols[2]),
      text: cols[3],
      prefix: cols[4],
      prefixPos: cols[5],
      stem: cols[6],
      stemPos: cols[7],
      suffix: cols[8],
      suffixPos: cols[9],
      relTag: cols[10].trim(),
      relAr: cols[11].trim(),
      headRef: cols[12].trim(),
    };
    const arr = map.get(key);
    if (arr) arr.push(row);
    else map.set(key, [row]);
  }
  return map;
}

async function ensureNoorBayanLoaded(
  onStatus?: (status: SyntaxLoadStatus) => void
): Promise<Map<string, NoorBayanRow[]>> {
  if (noorIndexMap) {
    onStatus?.('ready');
    return noorIndexMap;
  }
  if (inflightNoorLoad) return inflightNoorLoad;

  inflightNoorLoad = (async () => {
    onStatus?.('loading-noorbayan');
    const tsv = await fetchLocalAssetText(NOORBAYAN_LOCAL_PATH);
    if (!tsv) {
      throw new Error('Could not load offline NoorBayan Treebank dataset (data/noorbayan-10-58.txt)');
    }
    onStatus?.('indexing');
    const idx = buildNoorBayanIndex(tsv);
    if (idx.size === 0) {
      throw new Error('NoorBayan Treebank dataset parsed with zero verses');
    }
    noorIndexMap = idx;
    onStatus?.('ready');
    return idx;
  })();

  try {
    return await inflightNoorLoad;
  } finally {
    inflightNoorLoad = null;
  }
}

// --- Shared Tag Helpers ---
function stripDiacritics(str: string): string {
  return str.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').trim();
}

function rawTagToPos(tag: string): PartOfSpeech {
  const u = (tag || '').toUpperCase();
  if (u === 'V' || u.startsWith('V')) return 'fil';
  if (
    u === 'N' ||
    u === 'PN' ||
    u === 'ADJ' ||
    u === 'PRON' ||
    u === 'DEM' ||
    u === 'REL' ||
    u === 'LOC' ||
    u === 'T' ||
    u === 'IMPN'
  ) {
    return 'ism';
  }
  return 'harf';
}

function posTagToBilingual(rawTag: string): { pos: PartOfSpeech; arabic: string; english: string; short: string } {
  const u = (rawTag || '').toUpperCase().trim();
  switch (u) {
    case 'V':
      return { pos: 'fil', arabic: 'فعل', english: 'Verb', short: 'V' };
    case 'N':
      return { pos: 'ism', arabic: 'اسم', english: 'Noun', short: 'N' };
    case 'PN':
      return { pos: 'ism', arabic: 'اسم علم', english: 'Proper Noun', short: 'PN' };
    case 'ADJ':
      return { pos: 'ism', arabic: 'صفة', english: 'Adjective', short: 'ADJ' };
    case 'PRON':
      return { pos: 'ism', arabic: 'ضمير', english: 'Pronoun', short: 'PRON' };
    case 'DEM':
      return { pos: 'ism', arabic: 'اسم إشارة', english: 'Demonstrative', short: 'DEM' };
    case 'REL':
      return { pos: 'ism', arabic: 'اسم موصول', english: 'Relative Pronoun', short: 'REL' };
    case 'LOC':
      return { pos: 'ism', arabic: 'ظرف مكان', english: 'Location Adverb', short: 'LOC' };
    case 'T':
      return { pos: 'ism', arabic: 'ظرف زمان', english: 'Time Adverb', short: 'T' };
    case 'P':
      return { pos: 'harf', arabic: 'حرف جر', english: 'Preposition', short: 'P' };
    case 'CONJ':
      return { pos: 'harf', arabic: 'حرف عطف', english: 'Conjunction', short: 'CONJ' };
    case 'SUB':
      return { pos: 'harf', arabic: 'حرف مصدري', english: 'Subordinating', short: 'SUB' };
    case 'NEG':
      return { pos: 'harf', arabic: 'حرف نفي', english: 'Negation', short: 'NEG' };
    case 'ACC':
      return { pos: 'harf', arabic: 'حرف نصب', english: 'Accusative Particle', short: 'ACC' };
    case 'COND':
      return { pos: 'harf', arabic: 'حرف شرط', english: 'Conditional', short: 'COND' };
    case 'INTG':
      return { pos: 'harf', arabic: 'حرف استفهام', english: 'Interrogative', short: 'INTG' };
    case 'EXP':
      return { pos: 'harf', arabic: 'حرف استثناء', english: 'Exception', short: 'EXP' };
    case 'RES':
      return { pos: 'harf', arabic: 'حرف حصر', english: 'Restriction', short: 'RES' };
    case 'EMPH':
      return { pos: 'harf', arabic: 'حرف توكيد', english: 'Emphasis', short: 'EMPH' };
    case 'CERT':
      return { pos: 'harf', arabic: 'حرف تحقيق', english: 'Certainty', short: 'CERT' };
    case 'VOC':
      return { pos: 'harf', arabic: 'حرف نداء', english: 'Vocative', short: 'VOC' };
    case 'FUT':
      return { pos: 'harf', arabic: 'حرف استقبال', english: 'Future', short: 'FUT' };
    case 'PRO':
      return { pos: 'harf', arabic: 'حرف نهي', english: 'Prohibition', short: 'PRO' };
    case 'REM':
      return { pos: 'harf', arabic: 'حرف استئناف', english: 'Resumption', short: 'REM' };
    case 'CIRC':
      return { pos: 'harf', arabic: 'حرف حال', english: 'Circumstantial', short: 'CIRC' };
    case 'RSLT':
      return { pos: 'harf', arabic: 'حرف جواب', english: 'Result', short: 'RSLT' };
    case 'PRP':
      return { pos: 'harf', arabic: 'حرف تعليل', english: 'Purpose', short: 'PRP' };
    default: {
      const p = rawTagToPos(u);
      return {
        pos: p,
        arabic: p === 'fil' ? 'فعل' : p === 'ism' ? 'اسم' : 'حرف',
        english: p === 'fil' ? 'Verb' : p === 'ism' ? 'Noun' : 'Particle',
        short: u || (p === 'fil' ? 'V' : p === 'ism' ? 'N' : 'P'),
      };
    }
  }
}

function elidedTagToPos(tag: string): { pos: PartOfSpeech; arabic: string; english: string; short: string } {
  const upper = (tag || 'N').toUpperCase();
  if (upper === 'V') return { pos: 'fil', arabic: 'فعل محذوف', english: 'Elided Verb', short: 'V' };
  if (upper === 'PRON') return { pos: 'ism', arabic: 'ضمير مستتر', english: 'Implied Pronoun', short: 'PRON' };
  if (upper === 'DEM') return { pos: 'ism', arabic: 'إشارة محذوف', english: 'Elided Dem.', short: 'DEM' };
  if (upper === 'P' || upper === 'CONJ' || upper === 'NEG') {
    return { pos: 'harf', arabic: 'حرف محذوف', english: 'Elided Particle', short: upper };
  }
  return { pos: 'ism', arabic: 'اسم محذوف', english: 'Elided Noun', short: upper };
}

function parseNodeNum(token: string): number {
  const m = token.trim().match(/^n(\d+)$/);
  return m ? Number(m[1]) : 0;
}

const PHRASE_CODE_RANK: Record<PhraseCode, number> = {
  PP: 0,
  SC: 1,
  VS: 2,
  NS: 3,
  CS: 4,
  S: 5,
};

function assignPhraseDepths(phrases: TreePhraseNode[]): void {
  const sorted = [...phrases].sort((a, b) => {
    const spanDiff = a.endNode - a.startNode - (b.endNode - b.startNode);
    if (spanDiff !== 0) return spanDiff;
    const rankDiff = (PHRASE_CODE_RANK[a.code] ?? 9) - (PHRASE_CODE_RANK[b.code] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return a.nodeNum - b.nodeNum;
  });

  // Reset first so repeated calls are deterministic
  for (const p of sorted) p.depth = 0;

  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    let maxChildDepth = -1;
    for (let j = 0; j < i; j++) {
      const other = sorted[j];
      const strictlyContained =
        other.startNode >= p.startNode &&
        other.endNode <= p.endNode &&
        (other.startNode > p.startNode || other.endNode < p.endNode);
      const crosses =
        (other.startNode < p.startNode &&
          other.endNode >= p.startNode &&
          other.endNode < p.endNode) ||
        (p.startNode < other.startNode &&
          p.endNode >= other.startNode &&
          p.endNode < other.endNode);
      if ((strictlyContained || crosses) && other.depth > maxChildDepth) {
        maxChildDepth = other.depth;
      }
    }
    p.depth = maxChildDepth + 1;
  }
}

function shortTagFromFeatures(pos: PartOfSpeech, rawFeatures: string[]): string {
  const s = new Set(rawFeatures);
  if (pos === 'fil') return 'V';
  if (pos === 'ism') {
    if (s.has('PN')) return 'PN';
    if (s.has('PRON')) return 'PRON';
    if (s.has('ADJ')) return 'ADJ';
    if (s.has('REL')) return 'REL';
    if (s.has('DEM')) return 'DEM';
    if (s.has('LOC')) return 'LOC';
    if (s.has('T')) return 'T';
    return 'N';
  }
  if (s.has('P')) return 'P';
  if (s.has('CONJ')) return 'CONJ';
  if (s.has('SUB')) return 'SUB';
  if (s.has('NEG')) return 'NEG';
  if (s.has('EXP')) return 'EXP';
  if (s.has('RES')) return 'RES';
  if (s.has('COND')) return 'COND';
  if (s.has('INTG')) return 'INTG';
  if (s.has('EMPH')) return 'EMPH';
  if (s.has('CERT')) return 'CERT';
  if (s.has('VOC')) return 'VOC';
  if (s.has('REM')) return 'REM';
  if (s.has('PRO')) return 'PRO';
  if (s.has('FUT')) return 'FUT';
  return 'P';
}

// --- Hydrate Official Leeds syntax.txt Graph ---
interface RawGraphNodeDef {
  nodeNums: number[];
  tag: string;
  value: string;
}

interface RawGraphEdgeDef {
  tag: string;
  dep: number;
  head: number;
}

function parseRawLeedsBlock(block: string): {
  nodeDefs: RawGraphNodeDef[];
  edgeDefs: RawGraphEdgeDef[];
} {
  const nodeDefs: RawGraphNodeDef[] = [];
  const edgeDefs: RawGraphEdgeDef[] = [];

  const lines = block.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('--') || line === 'go') continue;

    if (line.includes('=')) {
      const [lhs, rhs] = line.split('=').map((s) => s.trim());
      if (!lhs || !rhs) continue;
      const nodeNums = lhs.split(',').map(parseNodeNum).filter((n) => n > 0);
      const openIdx = rhs.indexOf('(');
      const closeIdx = rhs.lastIndexOf(')');
      if (openIdx === -1 || closeIdx === -1) continue;
      const tag = rhs.slice(0, openIdx).trim();
      const value = rhs.slice(openIdx + 1, closeIdx).trim();
      nodeDefs.push({ nodeNums, tag, value });
    } else {
      const openIdx = line.indexOf('(');
      const closeIdx = line.lastIndexOf(')');
      if (openIdx === -1 || closeIdx === -1) continue;
      const tag = line.slice(0, openIdx).trim();
      const inside = line.slice(openIdx + 1, closeIdx).trim();
      const [left, right] = inside.split('-').map((s) => s.trim());
      const dep = parseNodeNum(left);
      const head = parseNodeNum(right);
      if (dep > 0 && head > 0) {
        edgeDefs.push({ tag, dep, head });
      }
    }
  }

  return { nodeDefs, edgeDefs };
}

function alignLeedsWordSegments(
  corpusWord: CorpusVerseAnalysis['words'][number] | undefined,
  nodeNums: number[],
  wordGroupIndex: number,
  isReference: boolean,
  fallbackText?: string
): { fullText: string; segments: TreeSegmentNode[] } {
  const needed = nodeNums.length;
  if (!corpusWord) {
    const text = fallbackText || '…';
    return {
      fullText: text,
      segments: nodeNums.map((n, i) => ({
        nodeNum: n,
        wordGroupIndex,
        text: i === 0 ? text : 'ـ',
        pos: 'ism',
        posShortTag: 'N',
        roleArabic: isReference ? 'مرجع' : 'كلمة',
        roleEnglish: isReference ? 'Reference' : 'Word',
        isReference,
      })),
    };
  }

  // Merge DET (`ال`) into its following noun to match Leeds syntax.txt node counts exactly
  const merged: {
    text: string;
    pos: PartOfSpeech;
    posShortTag: string;
    roleArabic: string;
    roleEnglish: string;
  }[] = [];

  for (let i = 0; i < corpusWord.segments.length; i++) {
    const seg = corpusWord.segments[i];
    if (
      seg.isDeterminer &&
      i + 1 < corpusWord.segments.length &&
      corpusWord.segments[i + 1].pos === 'ism'
    ) {
      const next = corpusWord.segments[i + 1];
      merged.push({
        text: seg.text + next.text,
        pos: next.pos,
        posShortTag: shortTagFromFeatures(next.pos, next.rawFeatures),
        roleArabic: next.roleArabic,
        roleEnglish: next.roleEnglish,
      });
      i++;
    } else {
      merged.push({
        text: seg.text,
        pos: seg.pos,
        posShortTag: shortTagFromFeatures(seg.pos, seg.rawFeatures),
        roleArabic: seg.roleArabic,
        roleEnglish: seg.roleEnglish,
      });
    }
  }

  let chosen = merged;
  if (merged.length !== needed) {
    if (corpusWord.segments.length === needed) {
      chosen = corpusWord.segments.map((s) => ({
        text: s.text,
        pos: s.pos,
        posShortTag: shortTagFromFeatures(s.pos, s.rawFeatures),
        roleArabic: s.roleArabic,
        roleEnglish: s.roleEnglish,
      }));
    } else if (needed === 1) {
      const mainSeg =
        merged.find((m) => m.pos === 'fil') ||
        merged.find((m) => m.pos === 'ism') ||
        merged[merged.length - 1];
      chosen = [
        {
          text: corpusWord.fullText,
          pos: mainSeg?.pos || corpusWord.pos,
          posShortTag: mainSeg?.posShortTag || 'N',
          roleArabic: mainSeg?.roleArabic || corpusWord.irabArabic || 'كلمة',
          roleEnglish: mainSeg?.roleEnglish || corpusWord.irabEnglish || 'Word',
        },
      ];
    } else if (merged.length > needed) {
      chosen = [
        ...merged.slice(0, needed - 1),
        {
          text: merged
            .slice(needed - 1)
            .map((m) => m.text)
            .join(''),
          pos: merged[needed - 1].pos,
          posShortTag: merged[needed - 1].posShortTag,
          roleArabic: merged[needed - 1].roleArabic,
          roleEnglish: merged[needed - 1].roleEnglish,
        },
      ];
    } else {
      chosen = [...merged];
      while (chosen.length < needed) {
        chosen.push({
          text: 'ـ',
          pos: corpusWord.pos,
          posShortTag: corpusWord.pos === 'fil' ? 'V' : corpusWord.pos === 'ism' ? 'N' : 'P',
          roleArabic: 'مقطع',
          roleEnglish: 'Morpheme',
        });
      }
    }
  }

  return {
    fullText: corpusWord.fullText,
    segments: nodeNums.map((nodeNum, idx) => ({
      nodeNum,
      wordGroupIndex,
      text: chosen[idx].text,
      pos: chosen[idx].pos,
      posShortTag: chosen[idx].posShortTag,
      roleArabic: chosen[idx].roleArabic,
      roleEnglish: chosen[idx].roleEnglish,
      isReference,
    })),
  };
}

async function hydrateLeedsGraph(
  block: string,
  verseKey: string,
  graphIndex: number,
  totalGraphs: number,
  verseFallbackWords?: Map<number, string>
): Promise<SyntaxTreeGraph> {
  const { nodeDefs, edgeDefs } = parseRawLeedsBlock(block);

  const neededVerses = new Map<string, { surah: number; ayah: number }>();
  for (const nd of nodeDefs) {
    if (nd.tag === 'word' || nd.tag === 'reference') {
      const [sStr, aStr] = nd.value.split(':');
      const surah = Number(sStr);
      const ayah = Number(aStr);
      if (surah > 0 && ayah > 0) {
        neededVerses.set(`${surah}:${ayah}`, { surah, ayah });
      }
    }
  }

  const verseCorpusMap = new Map<string, CorpusVerseAnalysis>();
  await Promise.all(
    Array.from(neededVerses.entries()).map(async ([k, ref]) => {
      try {
        const analysis = await getVerseCorpusAnalysis(ref.surah, ref.ayah);
        verseCorpusMap.set(k, analysis);
      } catch {
        // ignore missing cross-verse reference when offline
      }
    })
  );

  const wordGroups: TreeWordGroup[] = [];
  const segmentNodes: TreeSegmentNode[] = [];
  const phrases: TreePhraseNode[] = [];
  const segmentByNode = new Map<number, TreeSegmentNode>();

  for (const nd of nodeDefs) {
    if (nd.tag === 'word' || nd.tag === 'reference') {
      const [sStr, aStr, wStr] = nd.value.split(':');
      const surah = Number(sStr);
      const ayah = Number(aStr);
      const wordPosition = Number(wStr);
      const vCorpus = verseCorpusMap.get(`${surah}:${ayah}`);
      const cWord = vCorpus?.words.find((w) => w.wordIndex === wordPosition);
      const groupIdx = wordGroups.length;
      const isReference = nd.tag === 'reference';
      const fallbackText =
        `${surah}:${ayah}` === verseKey ? verseFallbackWords?.get(wordPosition) : undefined;

      const aligned = alignLeedsWordSegments(
        cWord,
        nd.nodeNums,
        groupIdx,
        isReference,
        fallbackText
      );
      const group: TreeWordGroup = {
        index: groupIdx,
        kind: isReference ? 'reference' : 'token',
        location: nd.value,
        surah,
        ayah,
        wordPosition,
        fullText: aligned.fullText,
        startNode: nd.nodeNums[0],
        endNode: nd.nodeNums[nd.nodeNums.length - 1],
        segments: aligned.segments,
      };
      wordGroups.push(group);
      for (const seg of aligned.segments) {
        segmentNodes.push(seg);
        segmentByNode.set(seg.nodeNum, seg);
      }
    } else if (nd.tag in PHRASE_META) {
      const code = nd.tag as PhraseCode;
      const [sTok, eTok] = nd.value.split('-').map((s) => s.trim());
      const startNode = parseNodeNum(sTok);
      const endNode = parseNodeNum(eTok);
      const meta = PHRASE_META[code];
      if (nd.nodeNums[0] && startNode > 0 && endNode > 0) {
        phrases.push({
          nodeNum: nd.nodeNums[0],
          code,
          labelArabic: meta.arabic,
          labelEnglish: meta.english,
          tone: meta.tone,
          startNode,
          endNode,
          depth: 0,
        });
      }
    } else {
      const info = elidedTagToPos(nd.tag);
      const groupIdx = wordGroups.length;
      const hasArabicElided = nd.value && nd.value !== '*';
      const seg: TreeSegmentNode = {
        nodeNum: nd.nodeNums[0],
        wordGroupIndex: groupIdx,
        text: hasArabicElided ? nd.value : '(*)',
        pos: info.pos,
        posShortTag: info.short,
        roleArabic: info.arabic,
        roleEnglish: info.english,
        isElided: true,
      };
      wordGroups.push({
        index: groupIdx,
        kind: 'elided',
        fullText: hasArabicElided ? `(${nd.value})` : '(*)',
        elidedTag: nd.tag,
        elidedValue: nd.value,
        startNode: nd.nodeNums[0],
        endNode: nd.nodeNums[0],
        segments: [seg],
      });
      segmentNodes.push(seg);
      segmentByNode.set(seg.nodeNum, seg);
    }
  }

  assignPhraseDepths(phrases);

  const edges: TreeDependencyEdge[] = edgeDefs.map((ed, i) => {
    const base = DEPENDENCY_META[ed.tag.toLowerCase()] || {
      arabic: ed.tag,
      english: ed.tag,
      tone: 'teal' as RelationTone,
    };

    let labelArabic = base.arabic;
    let labelEnglish = base.english;

    if (ed.tag === 'subjx' || ed.tag === 'predx') {
      const headSeg = segmentByNode.get(ed.head);
      const headClean = headSeg ? stripDiacritics(headSeg.text) : '';
      if (headClean && headClean !== '(*)') {
        const isInnaLike = ['إن', 'أن', 'كأن', 'لكن', 'ليت', 'لعل'].some((k) =>
          headClean.includes(k)
        );
        if (isInnaLike) {
          const acc = resolveAccusativeParticleMeta(headClean);
          labelArabic = `${ed.tag === 'subjx' ? 'اسم' : 'خبر'} ${acc.ar}`;
          labelEnglish = `${ed.tag === 'subjx' ? 'Ism' : 'Khabar'} ${acc.en}`;
        } else {
          labelArabic = `${base.arabic} «${headClean}»`;
          labelEnglish =
            ed.tag === 'subjx'
              ? `Subject of "${headClean}"`
              : `Predicate of "${headClean}"`;
        }
      }
    }

    return {
      id: `leeds-edge-${verseKey}-${graphIndex}-${i}`,
      tag: ed.tag,
      dependentNode: ed.dep,
      headNode: ed.head,
      labelArabic,
      labelEnglish,
      tone: base.tone,
    };
  });

  return {
    id: `tree-leeds-${verseKey}-${graphIndex}`,
    graphIndex,
    totalGraphs,
    verseKey,
    source: 'official-treebank',
    wordGroups,
    segmentNodes,
    phrases,
    edges,
  };
}

// --- Split NoorBayan verse rows into independent sentence parts (connected components) ---
function splitNoorBayanComponents(rows: NoorBayanRow[]): NoorBayanRow[][] {
  if (rows.length <= 2) return [rows];
  const byIdx = new Map<number, NoorBayanRow>(rows.map((r) => [r.idx, r]));
  const adj = new Map<number, Set<number>>();
  for (const r of rows) {
    adj.set(r.idx, new Set());
  }
  for (const r of rows) {
    if (!r.headRef || r.headRef.startsWith('ext:')) continue;
    const hIdx = Number(r.headRef);
    if (!byIdx.has(hIdx)) continue;
    adj.get(r.idx)!.add(hIdx);
    adj.get(hIdx)!.add(r.idx);
  }

  const visited = new Set<number>();
  const comps: NoorBayanRow[][] = [];
  for (const r of rows) {
    if (visited.has(r.idx)) continue;
    const queue = [r.idx];
    const groupIdxSet = new Set<number>();
    visited.add(r.idx);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      groupIdxSet.add(cur);
      const neighbors = adj.get(cur);
      if (neighbors) {
        for (const n of neighbors) {
          if (!visited.has(n)) {
            visited.add(n);
            queue.push(n);
          }
        }
      }
    }
    const compRows = rows.filter((x) => groupIdxSet.has(x.idx));
    if (compRows.length > 0) comps.push(compRows);
  }

  // Sort components by their first word order
  comps.sort((a, b) => a[0].idx - b[0].idx);

  if (comps.length <= 1) return [rows];

  // Merge any components whose word spans interleave (e.g. `ولوْ ... لكان` wrapping `أنهُمْ ... إليْهمْ` in 49:5!)
  const merged: NoorBayanRow[][] = [];
  for (const comp of comps) {
    if (merged.length === 0) {
      merged.push([...comp]);
      continue;
    }
    const prev = merged[merged.length - 1];
    const prevMax = prev[prev.length - 1].idx;
    const compMin = comp[0].idx;
    const isTinyOrphan = comp.length === 1 && comp[0].wordPos === 0;
    if (compMin < prevMax || isTinyOrphan) {
      prev.push(...comp);
      prev.sort((a, b) => a.idx - b.idx);
    } else {
      merged.push([...comp]);
    }
  }
  return merged;
}

function detectSentenceType(
  rows: NoorBayanRow[]
): SyntaxTreeGraph['sentenceType'] | undefined {
  const rowIds = new Set(rows.map((r) => r.idx));
  const root = rows.find(
    (r) => !r.headRef || r.headRef.startsWith('ext:') || !rowIds.has(Number(r.headRef))
  );
  if (!root) return undefined;
  const stemUpper = (root.stemPos || '').toUpperCase();
  const prefixUpper = (root.prefixPos || '').toUpperCase();
  const relLower = (root.relTag || '').toLowerCase();
  if (prefixUpper === 'VOC' || stemUpper === 'VOC' || relLower === 'voc') {
    return { code: 'S', arabic: 'جملة نداء', english: 'vocative clause', tone: 'amber' };
  }
  const hasPredChild = rows.some(
    (r) =>
      Number(r.headRef) === root.idx &&
      r.relTag.toLowerCase().startsWith('pred')
  );
  if (stemUpper === 'V') {
    return { code: 'VS', arabic: 'جملة فعلية', english: 'verbal sentence', tone: 'emerald' };
  }
  if (hasPredChild || ['N', 'PN', 'PRON', 'DEM', 'REL', 'ADJ'].includes(stemUpper)) {
    return { code: 'NS', arabic: 'جملة اسمية', english: 'nominal sentence', tone: 'sky' };
  }
  if (stemUpper === 'COND') {
    return { code: 'CS', arabic: 'جملة شرطية', english: 'conditional sentence', tone: 'violet' };
  }
  return undefined;
}

function classifyNoorVerbPronounSuffix(
  rawStem: string,
  rawSuffix: string,
  isPassive: boolean
): { tag: string; labelArabic: string; labelEnglish: string; tone: RelationTone } {
  const clean = stripDiacritics(rawSuffix).replace(/ٱ/g, 'ا').replace(/ى/g, 'ي');

  const pureSubjSet = new Set(['وا', 'ون', 'تم', 'تما', 'تن', 'ت', 'ان', 'ين']);
  const pureObjSet = new Set(['ه', 'ها', 'هما', 'هم', 'هن', 'ك', 'كما', 'كم', 'كن', 'ني', 'ي']);

  if (pureObjSet.has(clean)) {
    return {
      tag: 'obj',
      labelArabic: 'مفعول به',
      labelEnglish: 'Direct Object',
      tone: 'sky',
    };
  }

  if (pureSubjSet.has(clean)) {
    return {
      tag: isPassive ? 'pass' : 'subj',
      labelArabic: isPassive ? 'نائب فاعل' : 'فاعل',
      labelEnglish: isPassive ? 'Passive Subject' : 'Subject',
      tone: 'sky',
    };
  }

  if (clean === 'نا') {
    const cleanStem = stripDiacritics(rawStem).replace(/ٱ/g, 'ا').replace(/ى/g, 'ي');
    const normStem = cleanStem.replace(/[أإآ]/g, 'ا');
    const isImperfect =
      /^(ي|ت|ن)/.test(normStem) &&
      normStem.length >= 4 &&
      !/^(توكل|تذكر|تاخر|تقدم|ترب|تنزل|تبع|نزل|نجي|نصر|نفع|نهي)/.test(normStem);
    const isPastAssimilatedNa = normStem === 'ك' || normStem === 'ام';
    const isSubjNa = !isImperfect && (rawStem.endsWith('ْ') || isPastAssimilatedNa);
    return isSubjNa
      ? {
          tag: isPassive ? 'pass' : 'subj',
          labelArabic: isPassive ? 'نائب فاعل' : 'فاعل',
          labelEnglish: isPassive ? 'Passive Subject' : 'Subject',
          tone: 'sky',
        }
      : {
          tag: 'obj',
          labelArabic: 'مفعول به',
          labelEnglish: 'Direct Object',
          tone: 'sky',
        };
  }

  // Combined Subject + Object pronouns (e.g. رَأَيْتُهُمْ, خَلَقْنَاكُمْ, جَعَلْنَاكُمْ, جَعَلُوهُ, يَأْمُرُونَكُمْ, جَعَلْتَنَا, أَتْبَعُونَا)
  if (/^(ت|تم|تما|تن|تمو|وا|ون|و|ن)(ه|ها|هما|هم|هن|ك|كما|كم|كن|ني|نا)$/.test(clean)) {
    return {
      tag: isPassive ? 'pass' : 'subj',
      labelArabic: isPassive ? 'نائب فاعل ومفعول به' : 'فاعل ومفعول به',
      labelEnglish: isPassive ? 'Passive Subj + Object' : 'Subject + Object',
      tone: 'amber',
    };
  }

  return {
    tag: 'obj',
    labelArabic: 'مفعول به',
    labelEnglish: 'Direct Object',
    tone: 'sky',
  };
}

// --- Hydrate Official NoorBayan EQTB Component Graph (Surahs 10–58) ---
function hydrateSingleNoorBayanGraph(
  surahNumber: number,
  ayahNumber: number,
  rows: NoorBayanRow[],
  corpus: CorpusVerseAnalysis | null,
  graphIndex: number,
  totalGraphs: number
): SyntaxTreeGraph {
  const verseKey = `${surahNumber}:${ayahNumber}`;
  const wordGroups: TreeWordGroup[] = [];
  const segmentNodes: TreeSegmentNode[] = [];
  const phrases: TreePhraseNode[] = [];
  const edges: TreeDependencyEdge[] = [];

  let nextNode = 1;
  const rowIdxSet = new Set(rows.map((r) => r.idx));

  // Helper: detect when NoorBayan's `ext:<x>` points to the same word's own prefix (e.g. `لتعارفُوا` -> `ext:ل`, `يأبتـ` -> `ext:ي`)
  const isSelfPrefixExtRef = (r: NoorBayanRow): boolean => {
    if (!r.headRef.startsWith('ext:') || !r.prefix) return false;
    const pUpper = (r.prefixPos || '').toUpperCase();
    if (pUpper === 'DET') return false;
    const extClean = stripDiacritics(r.headRef.slice(4));
    const prefClean = stripDiacritics(r.prefix);
    return Boolean(extClean && prefClean && (extClean === prefClean || prefClean.endsWith(extClean)));
  };

  // Add cross-verse external reference nodes only if truly external (not a self-prefix reference)
  const extNodeMap = new Map<string, number>();
  for (const r of rows) {
    if (r.headRef.startsWith('ext:') && !isSelfPrefixExtRef(r)) {
      const extText = r.headRef.slice(4).trim();
      if (extText && !extNodeMap.has(extText)) {
        const nodeNum = nextNode++;
        const groupIdx = wordGroups.length;
        const seg: TreeSegmentNode = {
          nodeNum,
          wordGroupIndex: groupIdx,
          text: extText,
          pos: 'harf',
          posShortTag: 'REF',
          roleArabic: 'مرجع سابق',
          roleEnglish: 'Prev. Clause Ref',
          isReference: true,
        };
        wordGroups.push({
          index: groupIdx,
          kind: 'reference',
          location: 'Prev',
          fullText: extText,
          startNode: nodeNum,
          endNode: nodeNum,
          segments: [seg],
        });
        segmentNodes.push(seg);
        extNodeMap.set(extText, nodeNum);
      }
    }
  }

  // Maps from NoorBayan row idx -> segment / phrase nodeNums
  const rowIdxToStemNode = new Map<number, number>();
  const rowIdxToPrefixNode = new Map<number, number>();
  const rowIdxToSuffixNode = new Map<number, number>();
  const rowIdxToRange = new Map<number, { start: number; end: number }>();
  const rowIdxToPPNode = new Map<number, number>();
  const rowByIdx = new Map<number, NoorBayanRow>(rows.map((r) => [r.idx, r]));
  const absorbedGenRowIds = new Set<number>();

  // 1. Create word groups, morpheme segments, intra-word edges, and word-level PP brackets
  for (const r of rows) {
    const isElided = r.wordPos === 0;
    const groupIdx = wordGroups.length;
    const cWord = !isElided ? corpus?.words.find((w) => w.wordIndex === r.wordPos) : undefined;

    if (isElided) {
      const info = elidedTagToPos(r.stemPos || 'N');
      const nodeNum = nextNode++;
      const cleanElided = r.text.replace(/^\(|\)$/g, '').trim();
      const seg: TreeSegmentNode = {
        nodeNum,
        wordGroupIndex: groupIdx,
        text: cleanElided === '*' ? '(*)' : cleanElided,
        pos: info.pos,
        posShortTag: info.short,
        roleArabic: info.arabic,
        roleEnglish: info.english,
        isElided: true,
      };
      wordGroups.push({
        index: groupIdx,
        kind: 'elided',
        fullText: cleanElided === '*' ? '(*)' : `(${cleanElided})`,
        elidedTag: r.stemPos || 'N',
        elidedValue: cleanElided,
        startNode: nodeNum,
        endNode: nodeNum,
        segments: [seg],
      });
      segmentNodes.push(seg);
      rowIdxToStemNode.set(r.idx, nodeNum);
      rowIdxToRange.set(r.idx, { start: nodeNum, end: nodeNum });
      continue;
    }

    const segs: TreeSegmentNode[] = [];
    const startNode = nextNode;

    const pUpper = (r.prefixPos || '').toUpperCase();
    const sUpper = (r.stemPos || '').toUpperCase();
    const fUpper = (r.suffixPos || '').toUpperCase();
    const hasRealPrefix = Boolean(r.prefix && pUpper !== 'DET');
    const hasRealSuffix = Boolean(r.suffix);

    // Prefix (e.g. و, ف, ب, ل, س)
    let prefixNodeNum: number | null = null;
    if (hasRealPrefix) {
      const pInfo = posTagToBilingual(r.prefixPos);
      prefixNodeNum = nextNode++;
      segs.push({
        nodeNum: prefixNodeNum,
        wordGroupIndex: groupIdx,
        text: r.prefix,
        pos: pInfo.pos,
        posShortTag: pInfo.short,
        roleArabic: pInfo.arabic,
        roleEnglish: pInfo.english,
      });
      rowIdxToPrefixNode.set(r.idx, prefixNodeNum);
    }

    // Stem (merge DET `ال` cleanly)
    const sInfo = posTagToBilingual(r.stemPos);
    const stemNodeNum = nextNode++;
    const stemDisplay = r.prefix && pUpper === 'DET' ? `${r.prefix}${r.stem}` : r.stem || r.text;
    segs.push({
      nodeNum: stemNodeNum,
      wordGroupIndex: groupIdx,
      text: stemDisplay,
      pos: sInfo.pos,
      posShortTag: sInfo.short,
      roleArabic: sInfo.arabic,
      roleEnglish: sInfo.english,
    });
    rowIdxToStemNode.set(r.idx, stemNodeNum);

    // Suffix (e.g. هُمْ, وا, نَا, كَ)
    let suffixNodeNum: number | null = null;
    if (hasRealSuffix) {
      const fInfo = posTagToBilingual(r.suffixPos || 'PRON');
      suffixNodeNum = nextNode++;
      segs.push({
        nodeNum: suffixNodeNum,
        wordGroupIndex: groupIdx,
        text: r.suffix,
        pos: fInfo.pos,
        posShortTag: fInfo.short,
        roleArabic: fInfo.arabic,
        roleEnglish: fInfo.english,
      });
      rowIdxToSuffixNode.set(r.idx, suffixNodeNum);
    }

    const endNode = nextNode - 1;
    rowIdxToRange.set(r.idx, { start: startNode, end: endNode });

    // Intra-word edges & automatic PP (جار ومجرور) brackets
    if (prefixNodeNum && pUpper === 'P') {
      // Preposition prefix (بِـ / لِـ / كَـ) -> stem (`مجرور`) wrapped in PP (`جار ومجرور`)
      edges.push({
        id: `noor-intra-p-${verseKey}-${r.idx}`,
        tag: 'gen',
        dependentNode: stemNodeNum,
        headNode: prefixNodeNum,
        labelArabic: 'مجرور',
        labelEnglish: 'Genitive',
        tone: 'rose',
      });
      const ppNodeNum = 10000 + phrases.length + 1;
      phrases.push({
        nodeNum: ppNodeNum,
        code: 'PP',
        labelArabic: PHRASE_META.PP.arabic,
        labelEnglish: PHRASE_META.PP.english,
        tone: 'rose',
        startNode: prefixNodeNum,
        endNode: suffixNodeNum ?? stemNodeNum,
        depth: 0,
      });
      rowIdxToPPNode.set(r.idx, ppNodeNum);
    } else if (prefixNodeNum && pUpper === 'EMPH') {
      // Emphasis lam prefix (لَكَانَ / لَقَدْ / لَيَكُونَنَّ) -> stem (`توكيد`)
      edges.push({
        id: `noor-intra-emph-${verseKey}-${r.idx}`,
        tag: 'emph',
        dependentNode: prefixNodeNum,
        headNode: stemNodeNum,
        labelArabic: 'توكيد',
        labelEnglish: 'Emphasis',
        tone: 'emerald',
      });
    }

    if (suffixNodeNum && (fUpper === 'PRON' || !fUpper)) {
      if (sInfo.pos === 'fil') {
        const isPassive = cWord?.voice === 'passive';
        const vPronMeta = classifyNoorVerbPronounSuffix(r.stem, r.suffix, isPassive);
        edges.push({
          id: `noor-intra-s-${verseKey}-${r.idx}`,
          tag: vPronMeta.tag,
          dependentNode: suffixNodeNum,
          headNode: stemNodeNum,
          labelArabic: vPronMeta.labelArabic,
          labelEnglish: vPronMeta.labelEnglish,
          tone: vPronMeta.tone,
        });
      } else if (sInfo.pos === 'ism') {
        edges.push({
          id: `noor-intra-s-${verseKey}-${r.idx}`,
          tag: 'poss',
          dependentNode: suffixNodeNum,
          headNode: stemNodeNum,
          labelArabic: 'مضاف إليه',
          labelEnglish: 'Possessive',
          tone: 'emerald',
        });
      } else if (sUpper === 'ACC') {
        const acc = resolveAccusativeParticleMeta(r.stem);
        edges.push({
          id: `noor-intra-s-${verseKey}-${r.idx}`,
          tag: 'subjx',
          dependentNode: suffixNodeNum,
          headNode: stemNodeNum,
          labelArabic: `اسم ${acc.ar}`,
          labelEnglish: `Ism ${acc.en}`,
          tone: 'emerald',
        });
      } else if (sUpper === 'P') {
        // Standalone preposition stem + attached pronoun (إِلَيْهِمْ, عَلَيْهِمْ, مِنْهُمْ, فِيهَا) -> PP bracket
        edges.push({
          id: `noor-intra-s-${verseKey}-${r.idx}`,
          tag: 'gen',
          dependentNode: suffixNodeNum,
          headNode: stemNodeNum,
          labelArabic: 'مجرور',
          labelEnglish: 'Genitive',
          tone: 'rose',
        });
        const ppNodeNum = 10000 + phrases.length + 1;
        phrases.push({
          nodeNum: ppNodeNum,
          code: 'PP',
          labelArabic: PHRASE_META.PP.arabic,
          labelEnglish: PHRASE_META.PP.english,
          tone: 'rose',
          startNode: stemNodeNum,
          endNode: suffixNodeNum,
          depth: 0,
        });
        rowIdxToPPNode.set(r.idx, ppNodeNum);
      } else if (sInfo.pos === 'harf') {
        edges.push({
          id: `noor-intra-s-${verseKey}-${r.idx}`,
          tag: 'gen',
          dependentNode: suffixNodeNum,
          headNode: stemNodeNum,
          labelArabic: 'مجرور',
          labelEnglish: 'Genitive',
          tone: 'rose',
        });
      }
    }

    wordGroups.push({
      index: groupIdx,
      kind: 'token',
      location: `${surahNumber}:${ayahNumber}:${r.wordPos}`,
      surah: surahNumber,
      ayah: ayahNumber,
      wordPosition: r.wordPos,
      fullText: cWord?.fullText || r.text,
      startNode,
      endNode,
      segments: segs,
    });
    segmentNodes.push(...segs);
  }

  // 2. Detect two-word prepositional phrases (e.g. `على الذين`, `في الأرض`, `من تحتهم`, `من شفيع`)
  // and wrap them in PP (`جار ومجرور`) — including attached suffixes on the genitive noun!
  for (let i = 0; i < rows.length - 1; i++) {
    const r = rows[i];
    const next = rows[i + 1];
    if (rowIdxToPPNode.has(r.idx)) continue;
    if ((r.stemPos || '').toUpperCase() !== 'P') continue;
    if (r.suffix) continue;
    if ((next.relTag || '').toLowerCase() !== 'gen' || Number(next.headRef) !== r.idx) continue;
    // Skip verbal complements like `حتى تخرج` so verbs aren't mislabeled as nominal PP
    if ((next.stemPos || '').toUpperCase() === 'V') continue;
    // Skip elided placeholders (wordPos === 0) so brackets only wrap visible Arabic words
    if (next.wordPos === 0) continue;
    const pStem = rowIdxToStemNode.get(r.idx);
    const nRange = rowIdxToRange.get(next.idx);
    if (!pStem || !nRange) continue;
    const ppNodeNum = 10000 + phrases.length + 1;
    phrases.push({
      nodeNum: ppNodeNum,
      code: 'PP',
      labelArabic: PHRASE_META.PP.arabic,
      labelEnglish: PHRASE_META.PP.english,
      tone: 'rose',
      startNode: pStem,
      endNode: nRange.end,
      depth: 0,
    });
    rowIdxToPPNode.set(r.idx, ppNodeNum);
    absorbedGenRowIds.add(next.idx);
  }

  // 3. Build subtree descendant map so verbal clauses (`خبر أن`, `جواب الشرط`) get clean VS (`جملة فعلية`) brackets!
  const childrenMap = new Map<number, number[]>();
  for (const r of rows) {
    if (!r.headRef || r.headRef.startsWith('ext:')) continue;
    const h = Number(r.headRef);
    if (!rowIdxSet.has(h)) continue;
    const list = childrenMap.get(h);
    if (list) list.push(r.idx);
    else childrenMap.set(h, [r.idx]);
  }

  const getSubtreeBounds = (
    rootIdx: number,
    forbiddenHeadIdx: number | null
  ): { startNode: number; endNode: number; count: number } | null => {
    const stack = [rootIdx];
    const seen = new Set<number>();
    let minNode = Infinity;
    let maxNode = -Infinity;
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (seen.has(cur) || cur === forbiddenHeadIdx) continue;
      seen.add(cur);
      const rng = rowIdxToRange.get(cur);
      if (rng) {
        if (rng.start < minNode) minNode = rng.start;
        if (rng.end > maxNode) maxNode = rng.end;
      }
      const ch = childrenMap.get(cur);
      if (ch) {
        for (const c of ch) stack.push(c);
      }
    }
    if (seen.size < 2 || !isFinite(minNode) || !isFinite(maxNode)) return null;
    // Check forbiddenHeadNode is strictly outside [minNode, maxNode]
    if (forbiddenHeadIdx !== null) {
      const hRng = rowIdxToRange.get(forbiddenHeadIdx);
      if (hRng && hRng.end >= minNode && hRng.start <= maxNode) {
        return null;
      }
    }
    return { startNode: minNode, endNode: maxNode, count: seen.size };
  };

  // 4. Emit inter-word dependency edges (inner edges first, outer PP/VS clause edges after!)
  const deferredClauseEdges: TreeDependencyEdge[] = [];

  for (const r of rows) {
    if (!r.relTag || !r.headRef) continue;
    let headNode: number | undefined;
    let headIdx: number | null = null;
    if (r.headRef.startsWith('ext:')) {
      headNode = isSelfPrefixExtRef(r)
        ? rowIdxToPrefixNode.get(r.idx)
        : extNodeMap.get(r.headRef.slice(4).trim());
    } else {
      headIdx = Number(r.headRef);
      headNode = rowIdxToStemNode.get(headIdx) ?? rowIdxToPrefixNode.get(headIdx);
    }
    if (!headNode) continue;

    const pUpper = (r.prefixPos || '').toUpperCase();
    const sUpper = (r.stemPos || '').toUpperCase();
    const rLower = r.relTag.toLowerCase().trim();

    // Case A: Preposition-prefix word (`لَهُمْ`, `بِسْمِ`, `كَمَثَلِ`) -> NoorBayan puts `gen` pointing to the PP governor!
    // Emit `متعلق` from its PP bracket -> governor head!
    if (pUpper === 'P' && rLower === 'gen' && rowIdxToPPNode.has(r.idx)) {
      const ppNode = rowIdxToPPNode.get(r.idx)!;
      deferredClauseEdges.push({
        id: `noor-pp-link-${verseKey}-${r.idx}`,
        tag: 'link',
        dependentNode: ppNode,
        headNode,
        labelArabic: 'متعلق',
        labelEnglish: 'Related (PP)',
        tone: 'amber',
      });
      continue;
    }

    // Case B: Standalone PP or `P + suffix` (`إِلَيْهِمْ`) whose `link` attaches from its PP bracket -> governor!
    if (rLower === 'link' && rowIdxToPPNode.has(r.idx)) {
      const ppNode = rowIdxToPPNode.get(r.idx)!;
      deferredClauseEdges.push({
        id: `noor-pp-link-${verseKey}-${r.idx}`,
        tag: 'link',
        dependentNode: ppNode,
        headNode,
        labelArabic: 'متعلق',
        labelEnglish: 'Related (PP)',
        tone: 'amber',
      });
      continue;
    }

    const depNode = rowIdxToStemNode.get(r.idx);
    if (!depNode || depNode === headNode) continue;

    const resolved = resolveNoorBayanDependencyMeta(r.relTag, r.relAr);

    // Case C: Subordinate verbal/relative/object clause (`خبر أن`, `جواب الشرط`, `خبر`, `حال`, `صلة`, `مفعول به`)
    // -> wrap multi-word subtree in VS / SC bracket!
    const isVerbClause =
      sUpper === 'V' &&
      (rLower.startsWith('pred') ||
        rLower === 'rslt' ||
        rLower === 'circ' ||
        rLower === 'cond' ||
        rLower === 'sub' ||
        rLower === 'obj');
    const isSubClause = rLower === 'sub' && (sUpper === 'NEG' || sUpper === 'PRON' || sUpper === 'V');
    const isClauseRole = isVerbClause || isSubClause;

    if (isClauseRole && !absorbedGenRowIds.has(r.idx)) {
      const bounds = getSubtreeBounds(r.idx, headIdx);
      if (bounds) {
        const phraseCode: PhraseCode =
          rLower === 'sub' ? 'SC' : rLower === 'cond' ? 'CS' : 'VS';
        const phraseMeta = PHRASE_META[phraseCode];
        const vsNodeNum = 10000 + phrases.length + 1;
        phrases.push({
          nodeNum: vsNodeNum,
          code: phraseCode,
          labelArabic:
            rLower === 'sub'
              ? 'صلة الموصول'
              : rLower === 'rslt'
                ? 'جواب الشرط'
                : rLower === 'circ'
                  ? 'جملة حالية'
                  : phraseMeta.arabic,
          labelEnglish:
            rLower === 'sub'
              ? 'Relative / Sub. Clause'
              : rLower === 'rslt'
                ? 'Conditional Result'
                : rLower === 'circ'
                  ? 'Circumstantial Clause'
                  : phraseMeta.english,
          tone:
            rLower === 'rslt' || rLower === 'sub' || rLower === 'cond'
              ? 'violet'
              : rLower === 'circ'
                ? 'rose'
                : 'emerald',
          startNode: bounds.startNode,
          endNode: bounds.endNode,
          depth: 0,
        });
        deferredClauseEdges.push({
          id: `noor-edge-${verseKey}-${r.idx}`,
          tag: resolved.tag,
          dependentNode: vsNodeNum,
          headNode,
          labelArabic: resolved.labelArabic,
          labelEnglish: resolved.labelEnglish,
          tone: rLower === 'rslt' || rLower === 'sub' ? 'violet' : resolved.tone,
        });
        continue;
      }
    }

    // Standard inter-word dependency edge
    const headRow = headIdx !== null ? rowByIdx.get(headIdx) : undefined;
    edges.push({
      id: `noor-edge-${verseKey}-${r.idx}`,
      tag: resolved.tag,
      dependentNode: depNode,
      headNode,
      labelArabic: resolved.labelArabic,
      labelEnglish: resolved.labelEnglish,
      tone:
        rLower === 'gen' && headRow?.stemPos?.toUpperCase() === 'P'
          ? 'rose'
          : resolved.tone,
    });
  }

  assignPhraseDepths(phrases);

  return {
    id: `tree-noorbayan-${verseKey}-${graphIndex}`,
    graphIndex,
    totalGraphs,
    verseKey,
    source: 'noorbayan-treebank',
    sentenceType: detectSentenceType(rows),
    wordGroups,
    segmentNodes,
    phrases,
    edges: [...edges, ...deferredClauseEdges],
  };
}

function hydrateNoorBayanGraphs(
  surahNumber: number,
  ayahNumber: number,
  rows: NoorBayanRow[],
  corpus: CorpusVerseAnalysis | null
): SyntaxTreeGraph[] {
  const parts = splitNoorBayanComponents(rows);
  return parts.map((compRows, idx) =>
    hydrateSingleNoorBayanGraph(
      surahNumber,
      ayahNumber,
      compRows,
      corpus,
      idx + 1,
      parts.length
    )
  );
}

// --- Public Entry Point: Unified Official Leeds (1–9, 59–114) + NoorBayan EQTB (10–58) ---
export async function getVerseSyntaxTrees(
  surahNumber: number,
  ayahNumber: number,
  corpusFallback: CorpusVerseAnalysis | null,
  onStatus?: (status: SyntaxLoadStatus) => void,
  verseFallbackWords?: Map<number, string>
): Promise<SyntaxTreeGraph[]> {
  const verseKey = `${surahNumber}:${ayahNumber}`;
  const cached = parsedTreeCache.get(verseKey);
  if (cached) {
    onStatus?.('ready');
    return cached;
  }

  // Surahs 10–58: Load directly from bundled offline NoorBayan Extended Quranic Treebank!
  const isNoorRange = surahNumber >= 10 && surahNumber <= 58;

  if (!isNoorRange) {
    // Surahs 1–9 & 59–114: Official University of Leeds Quranic Arabic Corpus Dependency Treebank
    const leedsIndex = await ensureLeedsLoaded(onStatus);
    const blocks = leedsIndex.get(verseKey);
    if (blocks && blocks.length > 0) {
      const graphs = await Promise.all(
        blocks.map((block, i) =>
          hydrateLeedsGraph(block, verseKey, i + 1, blocks.length, verseFallbackWords)
        )
      );
      parsedTreeCache.set(verseKey, graphs);
      return graphs;
    }
  }

  // NoorBayan EQTB for Surahs 10–58 (or any verse missing from Leeds)
  const noorIndex = await ensureNoorBayanLoaded(onStatus);
  const noorRows = noorIndex.get(verseKey);
  if (noorRows && noorRows.length > 0) {
    const corpus =
      corpusFallback ||
      (await getVerseCorpusAnalysis(surahNumber, ayahNumber).catch(() => null));
    const result = hydrateNoorBayanGraphs(surahNumber, ayahNumber, noorRows, corpus);
    parsedTreeCache.set(verseKey, result);
    return result;
  }

  // Only reached for single-word disconnected letters (e.g. الم 2:1) not in Leeds graph list
  const corpus = corpusFallback || (await getVerseCorpusAnalysis(surahNumber, ayahNumber));
  const wordIndexToNode = new Map<number, number>();
  corpus.words.forEach((cw, idx) => {
    wordIndexToNode.set(cw.wordIndex, idx + 1);
  });
  const fallbackEdges: TreeDependencyEdge[] = corpus.detectedLinks
    .map((lnk, i) => {
      const dependentNode = wordIndexToNode.get(lnk.toPosition);
      const headNode = wordIndexToNode.get(lnk.fromPosition);
      if (!dependentNode || !headNode) return null;
      return {
        id: `fallback-edge-${verseKey}-${i}`,
        tag: 'link',
        dependentNode,
        headNode,
        labelArabic: lnk.labelArabic,
        labelEnglish: lnk.labelEnglish,
        tone: lnk.tone,
      };
    })
    .filter((e): e is TreeDependencyEdge => Boolean(e));

  const fallback: SyntaxTreeGraph = {
    id: `tree-fallback-${verseKey}`,
    graphIndex: 1,
    totalGraphs: 1,
    verseKey,
    source: 'morphology-derived',
    wordGroups: corpus.words.map((cw, idx) => ({
      index: idx,
      kind: 'token',
      location: `${surahNumber}:${ayahNumber}:${cw.wordIndex}`,
      surah: surahNumber,
      ayah: ayahNumber,
      wordPosition: cw.wordIndex,
      fullText: cw.fullText,
      startNode: idx + 1,
      endNode: idx + 1,
      segments: [
        {
          nodeNum: idx + 1,
          wordGroupIndex: idx,
          text: cw.fullText,
          pos: cw.pos,
          posShortTag: cw.pos === 'fil' ? 'V' : cw.pos === 'ism' ? 'N' : 'P',
          roleArabic: cw.irabArabic || 'كلمة',
          roleEnglish: cw.irabEnglish || 'Word',
        },
      ],
    })),
    segmentNodes: corpus.words.map((cw, idx) => ({
      nodeNum: idx + 1,
      wordGroupIndex: idx,
      text: cw.fullText,
      pos: cw.pos,
      posShortTag: cw.pos === 'fil' ? 'V' : cw.pos === 'ism' ? 'N' : 'P',
      roleArabic: cw.irabArabic || 'كلمة',
      roleEnglish: cw.irabEnglish || 'Word',
    })),
    phrases: [],
    edges: fallbackEdges,
  };
  parsedTreeCache.set(verseKey, [fallback]);
  return [fallback];
}

function inferRootSentenceMeta(
  verse: VerseBlockData,
  graphs: SyntaxTreeGraph[]
): { code: PhraseCode; labelArabic: string; labelEnglish: string; tone: RelationTone } {
  // Prefer explicit sentenceType from NoorBayan root analysis
  const explicit = graphs.find((g) => g.sentenceType)?.sentenceType;
  if (explicit) {
    return {
      code: explicit.code,
      labelArabic: explicit.arabic,
      labelEnglish: `${explicit.code} · ${
        explicit.english.charAt(0).toUpperCase() + explicit.english.slice(1)
      }`,
      tone: explicit.tone,
    };
  }

  // Prefer the widest sentence-level phrase from the treebank (Leeds / NoorBayan)
  const sentPhrases = graphs
    .flatMap((g) => g.phrases)
    .filter((p) => p.code !== 'PP')
    .sort((a, b) => b.endNode - b.startNode - (a.endNode - a.startNode));
  if (sentPhrases.length > 0) {
    const top = sentPhrases[0];
    const meta = PHRASE_META[top.code];
    return {
      code: top.code,
      labelArabic: meta.arabic,
      labelEnglish: `${top.code} · ${meta.english}`,
      tone: top.code === 'VS' ? 'amber' : top.code === 'NS' ? 'sky' : meta.tone,
    };
  }

  // Inspect first visible word(s) across graphs
  const firstTokens = graphs.flatMap((g) =>
    g.wordGroups.filter((wg) => wg.kind === 'token')
  );
  const firstSeg =
    firstTokens[0]?.segments.find((s) => s.pos === 'fil' || s.pos === 'ism') ||
    firstTokens[0]?.segments[0];
  const hasElidedVerb = graphs.some((g) =>
    g.wordGroups.some((wg) => wg.kind === 'elided' && wg.elidedTag?.toUpperCase() === 'V')
  );
  const hasVerb =
    hasElidedVerb ||
    firstSeg?.pos === 'fil' ||
    verse.words.some((w) => w.pos === 'fil');
  const hasCond = firstTokens[0]?.segments.some(
    (s) => s.posShortTag.toUpperCase() === 'COND'
  );
  const hasVoc = firstTokens[0]?.segments.some(
    (s) => s.posShortTag.toUpperCase() === 'VOC'
  );

  if (hasCond) {
    return {
      code: 'CS',
      labelArabic: PHRASE_META.CS.arabic,
      labelEnglish: `CS · ${PHRASE_META.CS.english}`,
      tone: 'violet',
    };
  }
  if (hasVoc) {
    return {
      code: 'S',
      labelArabic: 'جملة نداء',
      labelEnglish: 'S · Vocative Sentence',
      tone: 'amber',
    };
  }
  if (firstSeg?.pos === 'ism' && !hasElidedVerb) {
    return {
      code: 'NS',
      labelArabic: PHRASE_META.NS.arabic,
      labelEnglish: `NS · ${PHRASE_META.NS.english}`,
      tone: 'sky',
    };
  }
  if (hasVerb) {
    return {
      code: 'VS',
      labelArabic: PHRASE_META.VS.arabic,
      labelEnglish: `VS · ${PHRASE_META.VS.english}`,
      tone: 'amber',
    };
  }
  return {
    code: 'NS',
    labelArabic: PHRASE_META.NS.arabic,
    labelEnglish: `NS · ${PHRASE_META.NS.english}`,
    tone: 'sky',
  };
}

export function convertSyntaxTreesToCanvasAnnotations(
  verse: VerseBlockData,
  graphs: SyntaxTreeGraph[]
): { links: SyntaxLink[]; groups: PhraseGroup[] } {
  const posToWordId = new Map<number, string>();
  const indexByWordId = new Map<string, number>();
  verse.words.forEach((w, idx) => {
    posToWordId.set(w.position, w.id);
    if (!posToWordId.has(idx + 1)) posToWordId.set(idx + 1, w.id);
    indexByWordId.set(w.id, idx);
  });

  const contiguousWordIds = (startIdx: number, endIdx: number): string[] => {
    const lo = Math.max(0, Math.min(startIdx, endIdx));
    const hi = Math.min(verse.words.length - 1, Math.max(startIdx, endIdx));
    const ids: string[] = [];
    for (let i = lo; i <= hi; i++) {
      ids.push(verse.words[i].id);
    }
    return ids;
  };

  const links: SyntaxLink[] = [];
  const groups: PhraseGroup[] = [];
  const seenLinkKeys = new Set<string>();
  const seenGroupSpanLabels = new Set<string>();
  const seenGroupSpans = new Map<string, PhraseGroup>();
  const stamp = Date.now();

  const addGroup = (
    wordIds: string[],
    labelArabic: string,
    labelEnglish: string,
    tone: RelationTone,
    level: number,
    allowSameSpan = false
  ): PhraseGroup | null => {
    if (wordIds.length < 2) return null;
    const indices = wordIds
      .map((id) => indexByWordId.get(id))
      .filter((i): i is number => i !== undefined)
      .sort((a, b) => a - b);
    if (indices.length < 2) return null;
    const startIdx = indices[0];
    const endIdx = indices[indices.length - 1];
    const fullSpanIds = contiguousWordIds(startIdx, endIdx);
    const spanKey = `${startIdx}:${endIdx}`;
    const spanLabelKey = `${spanKey}:${labelArabic}`;
    if (seenGroupSpanLabels.has(spanLabelKey)) return null;
    if (!allowSameSpan && seenGroupSpans.has(spanKey)) {
      return seenGroupSpans.get(spanKey)!;
    }

    const grp: PhraseGroup = {
      id: `tgrp-${verse.id}-${groups.length}-${stamp}`,
      wordIds: fullSpanIds,
      labelArabic,
      labelEnglish,
      tone,
      level,
    };
    seenGroupSpanLabels.add(spanLabelKey);
    if (!seenGroupSpans.has(spanKey)) seenGroupSpans.set(spanKey, grp);
    groups.push(grp);
    return grp;
  };

  // Track inner phrases & clause-level relations per graph
  const adjGroupsByHead = new Map<number, number[]>();
  const possPairs: { startIdx: number; endIdx: number }[] = [];
  const appPairs: { startIdx: number; endIdx: number }[] = [];
  const conjPairs: { startIdx: number; endIdx: number }[] = [];
  const relClauseSpans: { startIdx: number; endIdx: number; labelAr: string; labelEn: string; tone: RelationTone }[] = [];
  const objPredPairs: { startIdx: number; endIdx: number; labelAr: string; labelEn: string; tone: RelationTone }[] = [];

  for (const graph of graphs) {
    const nodeToWordId = new Map<number, string>();
    const nodeToWordIdx = new Map<number, number>();
    for (const wg of graph.wordGroups) {
      if (wg.kind !== 'token') continue;
      if (wg.surah && wg.ayah && `${wg.surah}:${wg.ayah}` !== graph.verseKey) continue;
      if (!wg.wordPosition) continue;
      const wId = posToWordId.get(wg.wordPosition);
      if (!wId) continue;
      const wIdx = indexByWordId.get(wId);
      for (const seg of wg.segments) {
        nodeToWordId.set(seg.nodeNum, wId);
        if (wIdx !== undefined) nodeToWordIdx.set(seg.nodeNum, wIdx);
      }
    }

    const phraseAnchorWordId = new Map<number, string>();
    const phraseSpanByNode = new Map<number, { startIdx: number; endIdx: number }>();
    for (const p of graph.phrases) {
      let minIdx = Infinity;
      let maxIdx = -Infinity;
      let anchor: string | undefined;
      for (let n = p.startNode; n <= p.endNode; n++) {
        const wId = nodeToWordId.get(n);
        const wIdx = nodeToWordIdx.get(n);
        if (wId && !anchor) anchor = wId;
        if (wIdx !== undefined) {
          if (wIdx < minIdx) minIdx = wIdx;
          if (wIdx > maxIdx) maxIdx = wIdx;
        }
      }
      if (anchor) phraseAnchorWordId.set(p.nodeNum, anchor);
      if (isFinite(minIdx) && isFinite(maxIdx)) {
        phraseSpanByNode.set(p.nodeNum, { startIdx: minIdx, endIdx: maxIdx });
      }
    }

    // 1. Add treebank phrases directly (preserving real depth >= 3 without clamping!)
    for (const p of graph.phrases) {
      const span = phraseSpanByNode.get(p.nodeNum);
      if (!span || span.endIdx <= span.startIdx) continue;
      const spanIds = contiguousWordIds(span.startIdx, span.endIdx);
      const isFullVerse = spanIds.length >= verse.words.length;
      const baseLevel =
        p.code === 'PP'
          ? 0
          : isFullVerse
            ? Math.max(2, p.depth)
            : Math.max(1, p.depth);
      addGroup(
        spanIds,
        p.labelArabic,
        `${p.code} · ${p.labelEnglish}`,
        p.tone,
        baseLevel
      );
    }

    // 2. Collect edges for links AND Level 0/1 classical Tarkeeb phrases
    adjGroupsByHead.clear();
    for (const e of graph.edges) {
      const depWordId = nodeToWordId.get(e.dependentNode) || phraseAnchorWordId.get(e.dependentNode);
      const headWordId = nodeToWordId.get(e.headNode) || phraseAnchorWordId.get(e.headNode);
      if (!depWordId || !headWordId || depWordId === headWordId) continue;

      const sig = `${headWordId}->${depWordId}:${e.tag}`;
      if (!seenLinkKeys.has(sig)) {
        seenLinkKeys.add(sig);
        links.push({
          id: `tlnk-${verse.id}-${links.length}-${stamp}`,
          fromWordId: headWordId,
          toWordId: depWordId,
          labelArabic: e.labelArabic,
          labelEnglish: e.labelEnglish,
          tone: e.tone,
        });
      }

      const depIdx = indexByWordId.get(depWordId);
      const headIdx = indexByWordId.get(headWordId);
      if (depIdx === undefined || headIdx === undefined) continue;

      const tag = e.tag.toLowerCase();
      if (tag === 'adj') {
        const list = adjGroupsByHead.get(headIdx) || [];
        list.push(depIdx);
        adjGroupsByHead.set(headIdx, list);
      } else if (tag === 'poss') {
        const lo = Math.min(headIdx, depIdx);
        const hi = Math.max(headIdx, depIdx);
        if (hi - lo <= 3) possPairs.push({ startIdx: lo, endIdx: hi });
      } else if (tag === 'app') {
        const lo = Math.min(headIdx, depIdx);
        const hi = Math.max(headIdx, depIdx);
        if (hi - lo <= 2) appPairs.push({ startIdx: lo, endIdx: hi });
      } else if (tag === 'conj' && Math.abs(headIdx - depIdx) <= 2) {
        conjPairs.push({ startIdx: Math.min(headIdx, depIdx), endIdx: Math.max(headIdx, depIdx) });
      } else if (tag === 'sub') {
        const depSpan = phraseSpanByNode.get(e.dependentNode);
        if (depSpan && depSpan.endIdx > depSpan.startIdx) {
          relClauseSpans.push({
            startIdx: Math.min(headIdx, depSpan.startIdx),
            endIdx: Math.max(headIdx, depSpan.endIdx),
            labelAr: 'صلة الموصول',
            labelEn: 'Relative / Sub. Clause',
            tone: 'violet',
          });
        }
      } else if (tag === 'pred' || tag === 'predx' || tag === 'obj' || tag === 'rslt') {
        const depSpan = phraseSpanByNode.get(e.dependentNode);
        if (depSpan && depSpan.endIdx > depSpan.startIdx && depSpan.endIdx - depSpan.startIdx + 1 < verse.words.length) {
          objPredPairs.push({
            startIdx: depSpan.startIdx,
            endIdx: depSpan.endIdx,
            labelAr:
              tag === 'pred' || tag === 'predx'
                ? 'جملة خبر'
                : tag === 'rslt'
                  ? 'جواب الشرط'
                  : 'جملة مفعول به',
            labelEn:
              tag === 'pred' || tag === 'predx'
                ? 'Predicate Clause'
                : tag === 'rslt'
                  ? 'Conditional Result'
                  : 'Object Clause',
            tone: tag === 'rslt' ? 'violet' : tag === 'obj' ? 'amber' : 'emerald',
          });
        }
      }
    }

    // Group noun + all its adjectives into a single crisp مركب توصيفي (e.g., اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ in 1:1!)
    for (const [headIdx, depIndices] of adjGroupsByHead.entries()) {
      const sorted = [headIdx, ...depIndices].sort((a, b) => a - b);
      const lo = sorted[0];
      const hi = sorted[sorted.length - 1];
      if (hi - lo <= 5 && hi > lo) {
        addGroup(
          contiguousWordIds(lo, hi),
          'مركب توصيفي',
          'Adjective Phrase',
          'teal',
          0
        );
      }
    }
  }

  // 3. Emit Level-0 Idafah phrases (مركب إضافي), expanding to swallow any adjacent adjective phrase on the possessor (like 28:2 & 1:1!)
  for (const pp of possPairs) {
    let hi = pp.endIdx;
    for (const existing of groups) {
      if (existing.level !== 0) continue;
      const eStart = indexByWordId.get(existing.wordIds[0]);
      const eEnd = indexByWordId.get(existing.wordIds[existing.wordIds.length - 1]);
      if (eStart === pp.endIdx && eEnd !== undefined && eEnd > hi && eEnd - pp.startIdx <= 6) {
        hi = eEnd;
      }
    }
    const spanIds = contiguousWordIds(pp.startIdx, hi);
    addGroup(spanIds, 'مركب إضافي', 'Idafah Phrase', 'emerald', 0);
  }

  // 4. Emit Level-0 Appositive phrases (مركب بدلي) — expanding through attached Idafah/Adjective phrases (like 1:2 رَبِّ الْعَالَمِينَ)
  for (const ap of appPairs) {
    let hi = ap.endIdx;
    for (const existing of groups) {
      const eStart = indexByWordId.get(existing.wordIds[0]);
      const eEnd = indexByWordId.get(existing.wordIds[existing.wordIds.length - 1]);
      if (eStart === ap.endIdx && eEnd !== undefined && eEnd > hi && eEnd - ap.startIdx <= 5) {
        hi = eEnd;
      }
    }
    addGroup(contiguousWordIds(ap.startIdx, hi), 'مركب بدلي', 'Appositive Phrase', 'teal', 0);
  }

  // 5. Emit Level-1 subordinate / predicate / relative clauses
  for (const rc of relClauseSpans) {
    if (rc.endIdx - rc.startIdx + 1 < verse.words.length) {
      addGroup(
        contiguousWordIds(rc.startIdx, rc.endIdx),
        rc.labelAr,
        rc.labelEn,
        rc.tone,
        1
      );
    }
  }
  for (const op of objPredPairs) {
    addGroup(
      contiguousWordIds(op.startIdx, op.endIdx),
      op.labelAr,
      op.labelEn,
      op.tone,
      1
    );
  }

  // 6. Emit Level-0 fallback inner phrases if the verse has NO Level-0 bracket yet
  const hasLevel0 = groups.some((g) => g.level === 0);
  if (!hasLevel0 && conjPairs.length > 0) {
    for (const cp of conjPairs.slice(0, 2)) {
      addGroup(
        contiguousWordIds(cp.startIdx, cp.endIdx),
        'مركب عطفي',
        'Conjoined Phrase',
        'rose',
        0
      );
    }
  }

  // 7. If a verse still has no Level-0 phrase before adding the root sentence,
  // derive genuine Level-0 inner phrases from the closest grammatical links (adjacent first, then span <= 3)
  const distinctLevelsBeforeRoot = new Set(groups.map((g) => g.level));
  if (verse.words.length >= 3 && !distinctLevelsBeforeRoot.has(0)) {
    const candidateLinks = links
      .map((lnk) => {
        const fIdx = indexByWordId.get(lnk.fromWordId);
        const tIdx = indexByWordId.get(lnk.toWordId);
        if (fIdx === undefined || tIdx === undefined) return null;
        const lo = Math.min(fIdx, tIdx);
        const hi = Math.max(fIdx, tIdx);
        const spanLen = hi - lo + 1;
        if (spanLen < 2 || spanLen >= verse.words.length) return null;
        return { lnk, lo, hi, spanLen };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.spanLen - b.spanLen || a.lo - b.lo);

    for (const item of candidateLinks) {
      const { lnk, lo, hi, spanLen } = item;
      if (spanLen > 4) continue;
      const ar = lnk.labelArabic;
      const isGenOrPrep = ar.includes('مجرور') || ar.includes('متعلق');
      const isVerbArg = ar.includes('مفعول') || ar.includes('فاعل');
      const isMubtadaKhabar = ar.includes('خبر') || ar.includes('اسم');
      const isRelOrConj = ar.includes('صلة') || ar.includes('معطوف') || ar.includes('صفة') || ar.includes('بدل');
      const isAdvOrMod = ar.includes('حال') || ar.includes('تمييز') || ar.includes('مضاف') || ar.includes('توكيد');
      if (isGenOrPrep || isVerbArg || isMubtadaKhabar || isRelOrConj || isAdvOrMod) {
        addGroup(
          contiguousWordIds(lo, hi),
          isGenOrPrep
            ? 'جار ومجرور'
            : isVerbArg
              ? 'مركب فعلي'
              : isMubtadaKhabar
                ? 'مركب إسنادي'
                : isRelOrConj
                  ? ar.includes('صلة')
                    ? 'صلة الموصول'
                    : ar.includes('معطوف')
                      ? 'مركب عطفي'
                      : 'مركب توصيفي'
                  : 'مركب تقييدي',
          isGenOrPrep
            ? 'Prepositional Phrase'
            : isVerbArg
              ? 'Verb-Argument Phrase'
              : isMubtadaKhabar
                ? 'Predicative Phrase'
                : isRelOrConj
                  ? ar.includes('صلة')
                    ? 'Relative Clause'
                    : ar.includes('معطوف')
                      ? 'Conjoined Phrase'
                      : 'Descriptive Phrase'
                  : 'Modifier Phrase',
          isGenOrPrep ? 'sky' : isVerbArg ? 'amber' : isRelOrConj ? 'violet' : 'emerald',
          0
        );
        if (groups.filter((g) => g.level === 0).length >= 2) break;
      }
    }

    // Last resort for verses whose treebank links only point to elided/external nodes
    if (!groups.some((g) => g.level === 0) && candidateLinks.length > 0) {
      const shortest = candidateLinks[0];
      addGroup(
        contiguousWordIds(shortest.lo, shortest.hi),
        shortest.lnk.labelArabic || 'مركب لفظي',
        shortest.lnk.labelEnglish || 'Phrase',
        shortest.lnk.tone || 'teal',
        0
      );
    }
  }

  // 8. Ensure a full-verse Level-2 (Sentence) root bracket exists when verse has >= 2 words
  if (verse.words.length >= 2) {
    const fullIds = verse.words.map((w) => w.id);
    const existingRoot = groups.find((g) => g.wordIds.length >= verse.words.length);
    if (!existingRoot) {
      const rootMeta = inferRootSentenceMeta(verse, graphs);
      addGroup(fullIds, rootMeta.labelArabic, rootMeta.labelEnglish, rootMeta.tone, 2, true);
    } else if (existingRoot.level < 2) {
      existingRoot.level = 2;
    }
  }

  // 9. Guarantee all 3 levels (L1 Inner Phrase, L2 Clause, L3 Sentence) whenever verse has >= 3 words
  // and strict containment ordering across every bracket (no depth clamping for deep Leeds trees!)
  let normalized = normalizeBracketNestingLevels(groups, verse.words.map((w) => w.id));

  if (verse.words.length >= 3) {
    const allWordIds = verse.words.map((w) => w.id);
    const levels0 = () => new Set(normalized.map((g) => g.level));
    const spanBounds = (g: PhraseGroup) => ({
      s: indexByWordId.get(g.wordIds[0]) ?? 0,
      e: indexByWordId.get(g.wordIds[g.wordIds.length - 1]) ?? 0,
    });

    // 9a. If we only have Level 2 (e.g. short phrase without links), derive a Level-0 core phrase first
    if (!levels0().has(0) && !levels0().has(1) && levels0().has(2)) {
      const innerLen = Math.min(2, verse.words.length - 1);
      normalized.push({
        id: `tgrp-${verse.id}-l0-${stamp}`,
        wordIds: contiguousWordIds(0, innerLen - 1),
        labelArabic: 'مركب لفظي',
        labelEnglish: 'Core Phrase',
        tone: 'teal',
        level: 0,
      });
      normalized = normalizeBracketNestingLevels(normalized, allWordIds);
    }

    // 9b. If we have Level 1 + Level 2 (missing Level 0) and a genuine inner phrase exists,
    // pull the smallest strictly-contained phrase down to Level 0 (before 9c so we never undo 9c!).
    if (levels0().has(1) && levels0().has(2) && !levels0().has(0)) {
      const candidates = normalized
        .filter((g) => g.level === 1 && g.wordIds.length < verse.words.length)
        .sort((a, b) => a.wordIds.length - b.wordIds.length);
      if (candidates.length > 0) {
        const smallest = candidates[0];
        const sb = spanBounds(smallest);
        const isAlreadyContained = normalized.some((other) => {
          if (other.id === smallest.id) return false;
          const ob = spanBounds(other);
          return ob.s <= sb.s && ob.e >= sb.e && (ob.s < sb.s || ob.e > sb.e);
        });
        if (isAlreadyContained) {
          normalized = normalized.map((g) =>
            g.id === smallest.id ? { ...g, level: 0 } : g
          );
        }
      }
    }

    // 9c. If we have Level 0 + Level 2 (missing Level 1), promote or synthesize a genuine Level-1 clause
    // WITHOUT erasing the last Level-0 phrase!
    if (levels0().has(0) && levels0().has(2) && !levels0().has(1)) {
      const l0Groups = normalized
        .filter((g) => g.level === 0 && g.wordIds.length < verse.words.length)
        .sort((a, b) => b.wordIds.length - a.wordIds.length);

      if (l0Groups.length >= 2) {
        // Keep the shortest phrase on Level 0 and promote the widest (or earlier) non-contained one to Level 1
        const promoteTarget = l0Groups[0];
        normalized = normalized.map((g) =>
          g.id === promoteTarget.id ? { ...g, level: 1 } : g
        );
      } else if (l0Groups.length === 1) {
        const target = l0Groups[0];
        const tb = spanBounds(target);
        if (tb.e - tb.s + 1 < verse.words.length - 1) {
          // Wrap the inner phrase + an adjacent word into a wider Level-1 clause (strictly smaller than full verse)
          const clauseStart = tb.s > 0 ? tb.s - 1 : tb.s;
          const clauseEnd = tb.s > 0 ? tb.e : Math.min(verse.words.length - 1, tb.e + 1);
          const clauseIds = contiguousWordIds(clauseStart, clauseEnd);
          const rootMeta = inferRootSentenceMeta(verse, graphs);
          normalized.push({
            id: `tgrp-${verse.id}-clause-${stamp}`,
            wordIds: clauseIds,
            labelArabic: rootMeta.code === 'NS' ? 'شبه جملة / خبر' : 'جملة فرعية',
            labelEnglish: rootMeta.code === 'NS' ? 'Predicate / Clause' : 'Clause',
            tone: 'violet',
            level: 1,
          });
        } else {
          // Target already spans (verseLen - 1) words (like 1:1 [w2,w3,w4] or 1:6 [w2,w3]):
          // keep a distinct adjacent 2-word phrase on Level 0 and promote the wider phrase to Level 1!
          const uncoveredStart = tb.s > 0 ? 0 : verse.words.length - 2;
          const uncoveredEnd = Math.min(verse.words.length - 1, uncoveredStart + 1);
          normalized = normalized.map((g) =>
            g.id === target.id ? { ...g, level: 1 } : g
          );
          if (uncoveredEnd > uncoveredStart) {
            normalized.push({
              id: `tgrp-${verse.id}-l0pair-${stamp}`,
              wordIds: contiguousWordIds(uncoveredStart, uncoveredEnd),
              labelArabic: 'مركب لفظي',
              labelEnglish: 'Opening Phrase',
              tone: 'sky',
              level: 0,
            });
          }
        }
      }
      normalized = normalizeBracketNestingLevels(normalized, allWordIds);
    }

    // 9d. Final safety check: if a 3+-word verse still has {1,2} without 0 (e.g. sibling 2-word VS clauses),
    // pull the shortest Level-1 bracket down to Level 0 when another Level-1 bracket stays up.
    if (levels0().has(1) && levels0().has(2) && !levels0().has(0)) {
      const l1Groups = normalized
        .filter((g) => g.level === 1 && g.wordIds.length < verse.words.length)
        .sort((a, b) => a.wordIds.length - b.wordIds.length);
      if (l1Groups.length >= 2) {
        normalized = normalized.map((g) =>
          g.id === l1Groups[0].id ? { ...g, level: 0 } : g
        );
      }
    }
  }

  return { links, groups: normalized };
}
