import {
  AnalysisTag,
  getWordPosList,
  IrabCase,
  Morpheme,
  PartOfSpeech,
  PhraseGroup,
  POS_ORDER,
  RelationTone,
  SarfInfo,
  SyntaxLink,
  VerseBlockData,
  WordItem,
} from '../types/tarkeeb';
import { normalizeBracketNestingLevels } from '../utils/bracketLayout';

const CORPUS_URL =
  'https://cdn.jsdelivr.net/gh/mustafa0x/quran-morphology@master/quran-morphology.txt';
const IDB_NAME = 'tarkeeb_corpus_db_v1';
const IDB_STORE = 'datasets';
const IDB_KEY = 'quran-morphology-v1';

export type CorpusLoadStatus = 'checking-cache' | 'downloading' | 'indexing' | 'ready';

export interface CorpusMorphemeDetail {
  text: string;
  pos: PartOfSpeech;
  isPrefix: boolean;
  isSuffix: boolean;
  isDeterminer: boolean;
  roleArabic: string;
  roleEnglish: string;
  rawFeatures: string[];
}

export interface CorpusWordAnalysis {
  wordIndex: number; // 1-based position in the verse
  fullText: string;
  pos: PartOfSpeech;
  posList: PartOfSpeech[];
  irab: IrabCase | null;
  irabArabic: string;
  irabEnglish: string;
  root?: string;
  lemma?: string;
  verbForm?: string;
  morphologyType?: string;
  personGenderNumber?: string;
  definiteness?: 'definite' | 'indefinite';
  voice?: 'active' | 'passive';
  impliedPronoun?: string;
  isProperNoun: boolean;
  isAdjective: boolean;
  isRelative: boolean;
  isDemonstrative: boolean;
  isPronoun: boolean;
  isPreposition: boolean;
  isSubjunctiveParticle: boolean;
  isJussiveParticle: boolean;
  isInnaSister: boolean;
  hasPrefixPrep: boolean;
  hasSuffixPronoun: boolean;
  hasDeterminer: boolean;
  isIndefiniteTagged: boolean;
  isVerbMoodSubj: boolean;
  isVerbMoodJus: boolean;
  isLocOrTime: boolean;
  segments: CorpusMorphemeDetail[];
  cardMorphemes?: Morpheme[];
  tags: AnalysisTag[];
  sarf: SarfInfo;
  summaryArabic: string;
  summaryEnglish: string;
}

export interface CorpusDetectedLink {
  fromPosition: number;
  toPosition: number;
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  explanation: string;
}

export interface CorpusDetectedGroup {
  positions: number[];
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  level: number;
}

export interface CorpusVerseAnalysis {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  words: CorpusWordAnalysis[];
  detectedLinks: CorpusDetectedLink[];
  detectedGroups: CorpusDetectedGroup[];
  sourceLabel: string;
}

export type FieldCompareStatus = 'match' | 'mismatch' | 'missing' | 'na';

export interface WordComparisonResult {
  wordId: string;
  position: number;
  userText: string;
  corpusWord: CorpusWordAnalysis | null;
  posStatus: FieldCompareStatus;
  irabStatus: FieldCompareStatus;
  rootStatus: FieldCompareStatus;
  morphemeStatus: FieldCompareStatus;
  userPos: PartOfSpeech | null;
  userPosList: PartOfSpeech[];
  userIrab: IrabCase | null;
  userRoot?: string;
  userMorphemeCount: number;
  corpusMorphemeCount: number;
}

export interface VerseComparisonSummary {
  words: WordComparisonResult[];
  matchedCount: number;
  mismatchCount: number;
  missingCount: number;
  totalChecks: number;
  attemptedCount: number;
  accuracyPct: number;
  completionPct: number;
}

// In-memory index: verseKey ("28:5") -> raw tab-separated lines for that verse
let verseIndexMap: Map<string, string[]> | null = null;
let inflightLoad: Promise<Map<string, string[]>> | null = null;
const parsedVerseCache = new Map<string, CorpusVerseAnalysis>();

// --- IndexedDB Persistence ---

function openCorpusDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCachedCorpusText(): Promise<string | null> {
  const db = await openCorpusDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeCachedCorpusText(text: string): Promise<void> {
  const db = await openCorpusDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(text, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function buildVerseIndex(rawText: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const lines = rawText.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const firstTab = line.indexOf('\t');
    if (firstTab === -1) continue;
    const loc = line.slice(0, firstTab);
    const firstColon = loc.indexOf(':');
    if (firstColon === -1) continue;
    const secondColon = loc.indexOf(':', firstColon + 1);
    if (secondColon === -1) continue;
    const key = loc.slice(0, secondColon);
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(line);
    } else {
      map.set(key, [line]);
    }
  }
  return map;
}

export function isCorpusReady(): boolean {
  return verseIndexMap !== null;
}

export async function ensureCorpusLoaded(
  onStatus?: (status: CorpusLoadStatus) => void
): Promise<Map<string, string[]>> {
  if (verseIndexMap) {
    onStatus?.('ready');
    return verseIndexMap;
  }

  if (inflightLoad) {
    return inflightLoad;
  }

  inflightLoad = (async () => {
    onStatus?.('checking-cache');
    let rawText = await readCachedCorpusText();

    if (!rawText) {
      onStatus?.('downloading');
      const res = await fetch(CORPUS_URL);
      if (!res.ok) {
        throw new Error(`Could not download Quranic Arabic Corpus (HTTP ${res.status})`);
      }
      rawText = await res.text();
      if (!rawText || rawText.length < 100000) {
        throw new Error('Downloaded corpus file appears incomplete');
      }
      // Cache asynchronously for instant offline use in future sessions & APK
      void writeCachedCorpusText(rawText);
    }

    onStatus?.('indexing');
    const index = buildVerseIndex(rawText);
    verseIndexMap = index;
    onStatus?.('ready');
    return index;
  })();

  try {
    return await inflightLoad;
  } finally {
    inflightLoad = null;
  }
}

// --- Linguistic Decoding Tables ---

const VERB_FORM_LABELS: Record<string, string> = {
  '1': 'Form I (فَعَلَ)',
  '2': 'Form II (فَعَّلَ)',
  '3': 'Form III (فَاعَلَ)',
  '4': 'Form IV (أَفْعَلَ)',
  '5': 'Form V (تَفَعَّلَ)',
  '6': 'Form VI (تَفَاعَلَ)',
  '7': 'Form VII (انْفَعَلَ)',
  '8': 'Form VIII (افْتَعَلَ)',
  '9': 'Form IX (افْعَلَّ)',
  '10': 'Form X (اسْتَفْعَلَ)',
  '11': 'Form XI (افْعَالَّ)',
  '12': 'Form XII (افْعَوْعَلَ)',
};

const PGN_LABELS: Record<string, { arabic: string; english: string; implied?: string }> = {
  '1S': { arabic: 'متكلم مفرد', english: '1st Singular', implied: 'أَنَا (I)' },
  '1P': { arabic: 'متكلم جمع', english: '1st Plural', implied: 'نَحْنُ (We)' },
  '2MS': { arabic: 'مخاطب مفرد مذكر', english: '2nd Masc. Singular', implied: 'أَنْتَ (You · m.sg)' },
  '2FS': { arabic: 'مخاطب مفرد مؤنث', english: '2nd Fem. Singular', implied: 'أَنْتِ (You · f.sg)' },
  '2D': { arabic: 'مخاطب مثنى', english: '2nd Dual', implied: 'أَنْتُمَا (You two)' },
  '2MP': { arabic: 'مخاطب جمع مذكر', english: '2nd Masc. Plural', implied: 'أَنْتُمْ (You · m.pl)' },
  '2FP': { arabic: 'مخاطب جمع مؤنث', english: '2nd Fem. Plural', implied: 'أَنْتُنَّ (You · f.pl)' },
  '3MS': { arabic: 'غائب مفرد مذكر', english: '3rd Masc. Singular', implied: 'هُوَ (He)' },
  '3FS': { arabic: 'غائب مفرد مؤنث', english: '3rd Fem. Singular', implied: 'هِيَ (She)' },
  '3D': { arabic: 'غائب مثنى', english: '3rd Dual' },
  '3MD': { arabic: 'غائب مثنى مذكر', english: '3rd Masc. Dual', implied: 'هُمَا (They two)' },
  '3FD': { arabic: 'غائب مثنى مؤنث', english: '3rd Fem. Dual', implied: 'هُمَا (They two · f)' },
  '3MP': { arabic: 'غائب جمع مذكر', english: '3rd Masc. Plural', implied: 'هُمْ (They · m.pl)' },
  '3FP': { arabic: 'غائب جمع مؤنث', english: '3rd Fem. Plural', implied: 'هُنَّ (They · f.pl)' },
  MS: { arabic: 'مفرد مذكر', english: 'Masc. Singular' },
  FS: { arabic: 'مفرد مؤنث', english: 'Fem. Singular' },
  MD: { arabic: 'مثنى مذكر', english: 'Masc. Dual' },
  FD: { arabic: 'مثنى مؤنث', english: 'Fem. Dual' },
  MP: { arabic: 'جمع مذكر', english: 'Masc. Plural' },
  FP: { arabic: 'جمع مؤنث', english: 'Fem. Plural' },
  M: { arabic: 'مذكر', english: 'Masculine' },
  F: { arabic: 'مؤنث', english: 'Feminine' },
};

function formatRootSpaced(rawRoot: string): string {
  return Array.from(rawRoot.trim()).join(' ');
}

function mapRawPos(code: string): PartOfSpeech {
  if (code === 'V') return 'fil';
  if (code === 'N') return 'ism';
  return 'harf';
}

function describeParticleSegment(
  feats: Set<string>,
  fam: string | undefined,
  lemma: string | undefined
): { arabic: string; english: string } {
  if (feats.has('DET')) return { arabic: 'ال التعريف', english: 'Definite Article (Al-)' };
  if (feats.has('P')) return { arabic: 'حرف جر', english: 'Preposition' };
  if (feats.has('CONJ')) return { arabic: 'حرف عطف', english: 'Conjunction' };
  if (feats.has('REM')) return { arabic: 'حرف استئناف', english: 'Resumption Particle' };
  if (feats.has('SUB')) return { arabic: 'حرف مصدري / نصب', english: 'Subordinating / Nasb Particle' };
  if (feats.has('NEG')) return { arabic: 'حرف نفي', english: 'Negation Particle' };
  if (feats.has('PRO')) return { arabic: 'حرف نهي', english: 'Prohibition Particle' };
  if (feats.has('EMPH')) return { arabic: 'حرف توكيد', english: 'Emphasis Particle' };
  if (feats.has('CERT')) return { arabic: 'حرف تحقيق', english: 'Particle of Certainty' };
  if (feats.has('COND')) return { arabic: 'أداة شرط', english: 'Conditional Particle' };
  if (feats.has('INTG')) return { arabic: 'حرف استفهام', english: 'Interrogative Particle' };
  if (feats.has('EXP') || feats.has('RES')) return { arabic: 'أداة استثناء / حصر', english: 'Exception / Restriction' };
  if (feats.has('VOC')) return { arabic: 'حرف نداء', english: 'Vocative Particle' };
  if (feats.has('FUT')) return { arabic: 'حرف استقبال', english: 'Future Particle' };
  if (feats.has('PRP') || feats.has('CAUS')) return { arabic: 'حرف تعليل', english: 'Particle of Purpose/Cause' };
  if (feats.has('RSLT')) return { arabic: 'فاء السببية / الجواب', english: 'Result Particle' };
  if (feats.has('CIRC')) return { arabic: 'واو الحال', english: 'Circumstantial Particle' };
  if (feats.has('SUP')) return { arabic: 'حرف صلة / زائد', english: 'Supplemental Particle' };
  if (feats.has('RET') || feats.has('AMD')) return { arabic: 'حرف استدراك', english: 'Amendment / Retraction' };
  if (feats.has('ANS')) return { arabic: 'حرف جواب', english: 'Answer Particle' };
  if (feats.has('PREV')) return { arabic: 'حرف كافّ', english: 'Preventive Particle' };
  if (feats.has('EXL')) return { arabic: 'حرف تفصيل', english: 'Explanation Particle' };
  const normFam = fam ? fam.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') : '';
  const normLem = lemma ? lemma.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') : '';
  if (normFam === 'إن' || normLem === 'إن' || normLem === 'أن') {
    return { arabic: 'حرف ناسخ / توكيد', english: 'Accusative Particle (Inna)' };
  }
  return { arabic: 'حرف', english: 'Particle' };
}

function describeSegment(
  posCode: string,
  feats: Set<string>,
  fam: string | undefined,
  lemma: string | undefined,
  isSuffix: boolean
): { arabic: string; english: string } {
  if (posCode === 'P') {
    return describeParticleSegment(feats, fam, lemma);
  }

  if (posCode === 'V') {
    const isPassive = feats.has('PASS');
    if (feats.has('PERF')) {
      return isPassive
        ? { arabic: 'فعل ماضٍ مبني للمجهول', english: 'Passive Past Verb' }
        : { arabic: 'فعل ماضٍ', english: 'Past Verb' };
    }
    if (feats.has('IMPF')) {
      return isPassive
        ? { arabic: 'فعل مضارع مبني للمجهول', english: 'Passive Present Verb' }
        : { arabic: 'فعل مضارع', english: 'Present/Future Verb' };
    }
    if (feats.has('IMPV')) {
      return { arabic: 'فعل أمر', english: 'Imperative Verb' };
    }
    return { arabic: 'فعل', english: 'Verb' };
  }

  // Noun (N)
  if (feats.has('PRON')) {
    return isSuffix
      ? { arabic: 'ضمير متصل', english: 'Attached Pronoun' }
      : { arabic: 'ضمير منفصل', english: 'Detached Pronoun' };
  }
  if (feats.has('PN')) return { arabic: 'اسم علم', english: 'Proper Noun' };
  if (feats.has('REL')) return { arabic: 'اسم موصول', english: 'Relative Pronoun' };
  if (feats.has('DEM')) return { arabic: 'اسم إشارة', english: 'Demonstrative' };
  if (feats.has('INTG')) return { arabic: 'اسم استفهام', english: 'Interrogative Noun' };
  if (feats.has('COND')) return { arabic: 'اسم شرط', english: 'Conditional Noun' };
  if (feats.has('LOC')) return { arabic: 'ظرف مكان', english: 'Adverb of Place' };
  if (feats.has('T')) return { arabic: 'ظرف زمان', english: 'Adverb of Time' };
  if (feats.has('ACT_PCPL')) return { arabic: 'اسم فاعل', english: 'Active Participle' };
  if (feats.has('PASS_PCPL')) return { arabic: 'اسم مفعول', english: 'Passive Participle' };
  if (feats.has('VN')) return { arabic: 'مصدر', english: 'Verbal Noun (Masdar)' };
  if (feats.has('ADJ')) return { arabic: 'صفة / نعت', english: 'Adjective (Sifah)' };
  if (feats.has('GEN')) return { arabic: 'اسم مجرور', english: 'Genitive Noun' };
  if (feats.has('ACC')) return { arabic: 'اسم منصوب', english: 'Accusative Noun' };
  if (feats.has('NOM')) return { arabic: 'اسم مرفوع', english: 'Nominative Noun' };
  return { arabic: 'اسم', english: 'Noun' };
}

interface ParsedRawSegment {
  wordIndex: number;
  segIndex: number;
  text: string;
  posCode: string;
  pos: PartOfSpeech;
  features: string[];
  featSet: Set<string>;
  root?: string;
  lemma?: string;
  verbForm?: string;
  fam?: string;
  pgn?: string;
  isPrefix: boolean;
  isSuffix: boolean;
  isDeterminer: boolean;
  roleArabic: string;
  roleEnglish: string;
}

function parseRawLine(line: string): ParsedRawSegment | null {
  const parts = line.split('\t');
  if (parts.length < 4) return null;
  const locParts = parts[0].split(':');
  if (locParts.length < 4) return null;

  const wordIndex = Number(locParts[2]);
  const segIndex = Number(locParts[3]);
  const text = parts[1];
  const posCode = parts[2];
  const features = parts[3].trim().split('|').filter(Boolean);
  const featSet = new Set(features);

  let root: string | undefined;
  let lemma: string | undefined;
  let verbForm: string | undefined;
  let fam: string | undefined;
  let pgn: string | undefined;

  for (const f of features) {
    if (f.startsWith('ROOT:')) root = f.slice(5);
    else if (f.startsWith('LEM:')) lemma = f.slice(4);
    else if (f.startsWith('VF:')) verbForm = f.slice(3);
    else if (f.startsWith('FAM:')) fam = f.slice(4);
    else if (PGN_LABELS[f]) pgn = f;
  }

  const isPrefix = featSet.has('PREF');
  const isSuffix = featSet.has('SUFF');
  const isDeterminer = featSet.has('DET');
  const desc = describeSegment(posCode, featSet, fam, lemma, isSuffix);

  return {
    wordIndex,
    segIndex,
    text,
    posCode,
    pos: mapRawPos(posCode),
    features,
    featSet,
    root,
    lemma,
    verbForm,
    fam,
    pgn,
    isPrefix,
    isSuffix,
    isDeterminer,
    roleArabic: desc.arabic,
    roleEnglish: desc.english,
  };
}

function buildWordAnalysis(
  verseKey: string,
  wordIndex: number,
  rawSegs: ParsedRawSegment[]
): CorpusWordAnalysis {
  const fullText = rawSegs.map((s) => s.text).join('');

  // Identify stem segment (prefer V, then non-suffix N, then non-DET P, else first segment)
  const verbSeg = rawSegs.find((s) => s.posCode === 'V');
  const stemNounSeg = rawSegs.find((s) => s.posCode === 'N' && !s.isSuffix && !s.featSet.has('PRON'));
  const standalonePronSeg = rawSegs.find((s) => s.posCode === 'N' && s.featSet.has('PRON') && !s.isSuffix);
  const prepSeg = rawSegs.find((s) => s.posCode === 'P' && s.featSet.has('P'));
  const suffixPronSeg = rawSegs.find((s) => s.posCode === 'N' && s.featSet.has('PRON') && s.isSuffix);

  // Special case: preposition + attached pronoun (e.g., عَلَيْهِمْ, لَهُۥ, بِهِ)
  const isPrepPlusPron =
    !verbSeg && !stemNounSeg && Boolean(prepSeg) && Boolean(suffixPronSeg || standalonePronSeg);

  const primarySeg =
    verbSeg ||
    stemNounSeg ||
    (isPrepPlusPron ? prepSeg : undefined) ||
    standalonePronSeg ||
    rawSegs.find((s) => !s.isPrefix && !s.isSuffix) ||
    rawSegs[rawSegs.length - 1];

  const pos: PartOfSpeech = primarySeg.pos;

  // Determine I'rab case / mood
  let irab: IrabCase | null = null;
  let irabArabic = '';
  let irabEnglish = '';

  if (primarySeg.posCode === 'N') {
    if (primarySeg.featSet.has('NOM')) {
      irab = 'raf';
      irabArabic = 'مرفوع';
      irabEnglish = "Raf' (Nominative)";
    } else if (primarySeg.featSet.has('ACC')) {
      irab = 'nasb';
      irabArabic = 'منصوب';
      irabEnglish = 'Nasb (Accusative)';
    } else if (primarySeg.featSet.has('GEN')) {
      irab = 'jarr';
      irabArabic = 'مجرور';
      irabEnglish = 'Jarr (Genitive)';
    } else {
      irab = 'mabni';
      irabArabic = 'مبني';
      irabEnglish = 'Mabni (Fixed)';
    }
  } else if (primarySeg.posCode === 'V') {
    if (primarySeg.featSet.has('IMPF')) {
      if (primarySeg.featSet.has('MOOD:SUBJ')) {
        irab = 'nasb';
        irabArabic = 'منصوب';
        irabEnglish = 'Nasb (Subjunctive Mood)';
      } else if (primarySeg.featSet.has('MOOD:JUS')) {
        irab = 'jazm';
        irabArabic = 'مجزوم';
        irabEnglish = 'Jazm (Jussive Mood)';
      } else if (primarySeg.featSet.has('MOOD:IND')) {
        irab = 'raf';
        irabArabic = 'مرفوع';
        irabEnglish = "Raf' (Indicative Mood)";
      } else {
        irab = 'mabni';
        irabArabic = 'مبني';
        irabEnglish = 'Mabni (Fixed)';
      }
    } else {
      irab = 'mabni';
      irabArabic = 'مبني';
      irabEnglish = primarySeg.featSet.has('PERF')
        ? 'Mabni (Past Verb)'
        : 'Mabni (Imperative Verb)';
    }
  } else {
    irab = 'mabni';
    irabArabic = 'مبني';
    irabEnglish = 'Mabni (Particle)';
  }

  // Root, Lemma, Verb Form, Voice, PGN, Definiteness
  const rootSeg = rawSegs.find((s) => s.root);
  const root = rootSeg?.root ? formatRootSpaced(rootSeg.root) : undefined;
  const lemma = primarySeg.lemma || rootSeg?.lemma;
  const verbForm = primarySeg.verbForm ? VERB_FORM_LABELS[primarySeg.verbForm] : undefined;
  const voice: 'active' | 'passive' | undefined =
    primarySeg.posCode === 'V'
      ? primarySeg.featSet.has('PASS')
        ? 'passive'
        : 'active'
      : undefined;

  const pgnEntry = primarySeg.pgn ? PGN_LABELS[primarySeg.pgn] : undefined;
  const personGenderNumber = pgnEntry ? `${pgnEntry.arabic} · ${pgnEntry.english}` : undefined;

  const hasDeterminer = rawSegs.some((s) => s.isDeterminer);
  const isIndefiniteTagged = primarySeg.featSet.has('INDEF');
  const definiteness: 'definite' | 'indefinite' | undefined =
    primarySeg.posCode === 'N'
      ? hasDeterminer ||
        primarySeg.featSet.has('PN') ||
        primarySeg.featSet.has('PRON') ||
        primarySeg.featSet.has('REL') ||
        primarySeg.featSet.has('DEM') ||
        Boolean(suffixPronSeg)
        ? 'definite'
        : isIndefiniteTagged
          ? 'indefinite'
          : undefined
      : undefined;

  // Implied pronoun for verbs when no explicit nominative subject suffix is attached
  // (e.g. 1S, 1P, 2MS, 3MS, 3FS on IMPF/IMPV, or 3MS/3FS on PERF)
  let impliedPronoun: string | undefined;
  if (primarySeg.posCode === 'V' && primarySeg.pgn) {
    const pgnKey = primarySeg.pgn;
    const hasSubjectPronounSuffix =
      primarySeg.featSet.has('PERF') &&
      !['3MS', '3FS'].includes(pgnKey) &&
      Boolean(suffixPronSeg);
    const hasPluralVerbSuffix =
      ['2MP', '3MP', '2D', '3D', '3MD', '2FS', '2FP', '3FP'].includes(pgnKey) &&
      Boolean(suffixPronSeg);

    if (!hasSubjectPronounSuffix && !hasPluralVerbSuffix) {
      if (
        (primarySeg.featSet.has('IMPF') && ['1S', '1P', '2MS', '3MS', '3FS'].includes(pgnKey)) ||
        (primarySeg.featSet.has('PERF') && ['3MS', '3FS'].includes(pgnKey)) ||
        (primarySeg.featSet.has('IMPV') && pgnKey === '2MS')
      ) {
        impliedPronoun = PGN_LABELS[pgnKey]?.implied;
      }
    }
  }

  // Morphology Type label
  let morphologyType: string | undefined;
  if (primarySeg.posCode === 'V') {
    morphologyType = `${primarySeg.roleArabic} · ${primarySeg.roleEnglish}`;
  } else if (primarySeg.posCode === 'N') {
    if (primarySeg.featSet.has('ACT_PCPL')) morphologyType = 'اسم فاعل · Active Participle';
    else if (primarySeg.featSet.has('PASS_PCPL')) morphologyType = 'اسم مفعول · Passive Participle';
    else if (primarySeg.featSet.has('VN')) morphologyType = 'مصدر · Verbal Noun';
    else if (primarySeg.featSet.has('ADJ')) morphologyType = 'صفة · Adjective';
    else if (primarySeg.featSet.has('PN')) morphologyType = 'اسم علم · Proper Noun';
    else if (primarySeg.featSet.has('LOC')) morphologyType = 'ظرف مكان · Adverb of Place';
    else if (primarySeg.featSet.has('T')) morphologyType = 'ظرف زمان · Adverb of Time';
    else if (primarySeg.featSet.has('REL')) morphologyType = 'اسم موصول · Relative Pronoun';
    else if (primarySeg.featSet.has('DEM')) morphologyType = 'اسم إشارة · Demonstrative';
    else if (primarySeg.featSet.has('PRON')) morphologyType = 'ضمير · Pronoun';
  }

  // Build cardMorphemes (merging DET into its following noun so cards split only real clitics)
  const mergedForCard: Morpheme[] = [];
  for (let i = 0; i < rawSegs.length; i++) {
    const seg = rawSegs[i];
    if (seg.isDeterminer && i + 1 < rawSegs.length && rawSegs[i + 1].posCode === 'N') {
      const next = rawSegs[i + 1];
      mergedForCard.push({
        id: `cm-${verseKey}-${wordIndex}-${i}`,
        text: seg.text + next.text,
        pos: next.pos,
        roleArabic: next.roleArabic,
        roleEnglish: next.roleEnglish,
      });
      i++; // consumed next
    } else {
      mergedForCard.push({
        id: `cm-${verseKey}-${wordIndex}-${i}`,
        text: seg.text,
        pos: seg.pos,
        roleArabic: seg.roleArabic,
        roleEnglish: seg.roleEnglish,
      });
    }
  }
  const cardMorphemes = mergedForCard.length > 1 ? mergedForCard : undefined;

  // Build clean AnalysisTag[] for canvas cards
  const tags: AnalysisTag[] = [];
  const pushTag = (
    slug: string,
    arabic: string,
    english: string,
    category: AnalysisTag['category']
  ) => {
    if (tags.some((t) => t.arabic === arabic)) return;
    tags.push({
      id: `ctag-${verseKey}-${wordIndex}-${slug}`,
      arabic,
      english,
      category,
    });
  };

  const hasPrefixPrep = Boolean(prepSeg && (prepSeg.isPrefix || isPrepPlusPron));

  if (hasPrefixPrep && (stemNounSeg || isPrepPlusPron)) {
    pushTag('jar-majrur', 'جار ومجرور', 'Prepositional Phrase', 'phrase');
  }

  if (primarySeg.posCode === 'V') {
    if (primarySeg.featSet.has('PERF')) {
      pushTag('fil-madi', 'فعل ماضٍ', 'Past Verb', 'verbal');
    } else if (primarySeg.featSet.has('IMPF')) {
      pushTag('fil-mudari', 'فعل مضارع', 'Present/Future Verb', 'verbal');
    } else if (primarySeg.featSet.has('IMPV')) {
      pushTag('fil-amr', 'فعل أمر', 'Command Verb', 'verbal');
    }
    if (primarySeg.featSet.has('PASS')) {
      pushTag('fil-majhul', 'فعل مبني للمجهول', 'Passive Verb', 'verbal');
    }
  } else if (primarySeg.posCode === 'N') {
    if (primarySeg.featSet.has('REL')) {
      pushTag('ism-mawsul', 'اسم موصول', 'Relative Pronoun', 'phrase');
    } else if (primarySeg.featSet.has('DEM')) {
      pushTag('ism-isharah', 'اسم إشارة', 'Demonstrative', 'phrase');
    } else if (primarySeg.featSet.has('ADJ')) {
      pushTag('sifah', 'صفة / نعت', "Sifah / Na't (Adjective)", 'phrase');
    } else if (primarySeg.featSet.has('LOC') || primarySeg.featSet.has('T')) {
      pushTag('maful-fihi', 'مفعول فيه / ظرف', 'Adverb of Time/Place', 'verbal');
    } else if (primarySeg.featSet.has('PRON')) {
      pushTag('damir', 'ضمير منفصل', 'Detached Pronoun', 'phrase');
    } else if (primarySeg.featSet.has('ACT_PCPL')) {
      pushTag('ism-fail', 'اسم فاعل', 'Active Participle', 'phrase');
    } else if (primarySeg.featSet.has('PASS_PCPL')) {
      pushTag('ism-maful', 'اسم مفعول', 'Passive Participle', 'phrase');
    }
  } else if (!isPrepPlusPron) {
    // Standalone particle
    if (primarySeg.featSet.has('P')) {
      pushTag('harf-jarr', 'حرف جر', 'Preposition', 'particle');
    } else if (primarySeg.featSet.has('CONJ')) {
      pushTag('harf-atf', 'حرف عطف', 'Conjunction', 'particle');
    } else if (primarySeg.featSet.has('SUB')) {
      pushTag('harf-nasb', 'حرف نصب', 'Subjunctive Particle', 'particle');
    } else if (primarySeg.featSet.has('NEG')) {
      pushTag('harf-nafy', 'حرف نفي', 'Negation Particle', 'particle');
    } else if (primarySeg.featSet.has('COND')) {
      pushTag('harf-shart', 'أداة شرط', 'Conditional Tool', 'particle');
    } else if (primarySeg.featSet.has('INTG')) {
      pushTag('harf-istifham', 'حرف استفهام', 'Question Particle', 'particle');
    } else if (primarySeg.featSet.has('EMPH') || primarySeg.featSet.has('CERT') || primarySeg.fam === 'إِنّ') {
      pushTag('harf-tawkid', 'حرف توكيد', 'Emphasis Particle', 'particle');
    } else if (primarySeg.featSet.has('PRO')) {
      pushTag('harf-jazm', 'حرف جزم', 'Prohibition / Jussive', 'particle');
    }
  }

  if (suffixPronSeg && !isPrepPlusPron) {
    pushTag('damir-muttasil', 'ضمير متصل', 'Attached Pronoun', 'phrase');
  }

  const sarf: SarfInfo = {
    ...(root ? { root } : {}),
    ...(verbForm ? { form: verbForm } : {}),
    ...(lemma ? { pattern: lemma } : {}),
    ...(morphologyType ? { morphologyType } : {}),
    ...(impliedPronoun ? { impliedPronoun } : {}),
  };

  const summaryArabicParts = [primarySeg.roleArabic];
  if (irabArabic && primarySeg.posCode !== 'P') summaryArabicParts.push(irabArabic);
  if (pgnEntry && (primarySeg.posCode === 'V' || primarySeg.featSet.has('PRON'))) {
    summaryArabicParts.push(pgnEntry.arabic);
  }

  const summaryEnglishParts = [primarySeg.roleEnglish];
  if (irabEnglish && primarySeg.posCode !== 'P') summaryEnglishParts.push(irabEnglish);
  if (verbForm) summaryEnglishParts.push(verbForm.split(' ')[0] + ' ' + verbForm.split(' ')[1]);

  const posSet = new Set<PartOfSpeech>();
  for (const s of rawSegs) {
    if (!s.isDeterminer) {
      posSet.add(s.pos);
    }
  }
  if (posSet.size === 0) {
    posSet.add(pos);
  }
  const posList = POS_ORDER.filter((p) => posSet.has(p));

  return {
    wordIndex,
    fullText,
    pos,
    posList,
    irab,
    irabArabic,
    irabEnglish,
    root,
    lemma,
    verbForm,
    morphologyType,
    personGenderNumber,
    definiteness,
    voice,
    impliedPronoun,
    isProperNoun: primarySeg.featSet.has('PN'),
    isAdjective: primarySeg.featSet.has('ADJ'),
    isRelative: primarySeg.featSet.has('REL'),
    isDemonstrative: primarySeg.featSet.has('DEM'),
    isPronoun: primarySeg.featSet.has('PRON'),
    isPreposition: primarySeg.posCode === 'P' && primarySeg.featSet.has('P') && !isPrepPlusPron,
    isSubjunctiveParticle: primarySeg.posCode === 'P' && primarySeg.featSet.has('SUB'),
    isJussiveParticle:
      primarySeg.posCode === 'P' &&
      (() => {
        const cleanLem = primarySeg.lemma
          ? primarySeg.lemma.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
          : '';
        return (
          primarySeg.featSet.has('PRO') ||
          cleanLem === 'لم' ||
          cleanLem === 'لما' ||
          (primarySeg.featSet.has('COND') && cleanLem === 'إن')
        );
      })(),
    isInnaSister:
      Boolean(primarySeg.fam) &&
      primarySeg.fam!.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') === 'إن' &&
      !primarySeg.featSet.has('NEG'),
    hasPrefixPrep,
    hasSuffixPronoun: Boolean(suffixPronSeg),
    hasDeterminer,
    isIndefiniteTagged,
    isVerbMoodSubj: primarySeg.posCode === 'V' && primarySeg.featSet.has('MOOD:SUBJ'),
    isVerbMoodJus: primarySeg.posCode === 'V' && primarySeg.featSet.has('MOOD:JUS'),
    isLocOrTime: primarySeg.featSet.has('LOC') || primarySeg.featSet.has('T'),
    segments: rawSegs.map((s) => ({
      text: s.text,
      pos: s.pos,
      isPrefix: s.isPrefix,
      isSuffix: s.isSuffix,
      isDeterminer: s.isDeterminer,
      roleArabic: s.roleArabic,
      roleEnglish: s.roleEnglish,
      rawFeatures: s.features,
    })),
    cardMorphemes,
    tags,
    sarf,
    summaryArabic: summaryArabicParts.join(' · '),
    summaryEnglish: summaryEnglishParts.join(' · '),
  };
}

function detectSyntaxRelations(words: CorpusWordAnalysis[]): {
  links: CorpusDetectedLink[];
  groups: CorpusDetectedGroup[];
} {
  const links: CorpusDetectedLink[] = [];
  const groups: CorpusDetectedGroup[] = [];

  for (let i = 0; i < words.length - 1; i++) {
    const curr = words[i];
    const next = words[i + 1];

    // 1. Standalone Preposition -> Genitive Noun (جار ومجرور)
    if (
      curr.isPreposition &&
      next.pos === 'ism' &&
      (next.irab === 'jarr' || next.isRelative || next.isDemonstrative || next.isPronoun)
    ) {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'جار ← مجرور',
        labelEnglish: 'Prep → Genitive',
        tone: 'sky',
        explanation: `${curr.fullText} governs ${next.fullText} in Jarr (Genitive).`,
      });
      groups.push({
        positions: [curr.wordIndex, next.wordIndex],
        labelArabic: 'جار ومجرور',
        labelEnglish: 'Prepositional Phrase',
        tone: 'sky',
        level: 0,
      });
      continue;
    }

    // 2. Subjunctive particle (أَنْ / لَنْ / كَيْ) -> Subjunctive verb
    if (curr.isSubjunctiveParticle && next.isVerbMoodSubj) {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'ناصب ← فعل منصوب',
        labelEnglish: 'Subjunctive → Verb',
        tone: 'violet',
        explanation: `${curr.fullText} puts ${next.fullText} into Nasb (Subjunctive mood).`,
      });
      groups.push({
        positions: [curr.wordIndex, next.wordIndex],
        labelArabic: 'مصدر مؤول',
        labelEnglish: 'Interpreted Verbal Noun',
        tone: 'violet',
        level: 1,
      });
      continue;
    }

    // 3. Jussive particle (لَمْ / لَا الناهية / إِنْ) -> Jussive verb
    if (curr.isJussiveParticle && next.isVerbMoodJus) {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'جازم ← فعل مجزوم',
        labelEnglish: 'Jussive → Verb',
        tone: 'violet',
        explanation: `${curr.fullText} puts ${next.fullText} into Jazm (Jussive mood).`,
      });
      continue;
    }

    // 4. Inna & sisters -> Accusative noun
    if (curr.isInnaSister && next.pos === 'ism' && next.irab === 'nasb') {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'ناسخ ← اسم إنّ',
        labelEnglish: 'Inna → Subject (Nasb)',
        tone: 'emerald',
        explanation: `${curr.fullText} places ${next.fullText} into Nasb as Ism Inna.`,
      });
      continue;
    }

    // 5. Relative pronoun -> Following verb (صلة الموصول)
    if (curr.isRelative && next.pos === 'fil') {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'موصول ← صلة',
        labelEnglish: 'Relative → Clause',
        tone: 'violet',
        explanation: `${next.fullText} opens the Silah (relative clause) completing ${curr.fullText}.`,
      });
      continue;
    }

    // 6. Noun -> Matching Adjective (موصوف ← صفة)
    if (
      curr.pos === 'ism' &&
      !curr.isPronoun &&
      !curr.isRelative &&
      !curr.isDemonstrative &&
      next.pos === 'ism' &&
      next.isAdjective &&
      !next.hasPrefixPrep &&
      curr.irab &&
      curr.irab === next.irab &&
      (curr.definiteness === next.definiteness || (curr.isProperNoun && next.hasDeterminer))
    ) {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'موصوف ← صفة',
        labelEnglish: 'Noun → Adjective',
        tone: 'teal',
        explanation: `${next.fullText} agrees with ${curr.fullText} in ${curr.irabEnglish} case and definiteness.`,
      });
      groups.push({
        positions: [curr.wordIndex, next.wordIndex],
        labelArabic: 'مركب توصيفي',
        labelEnglish: 'Adjective Phrase',
        tone: 'teal',
        level: 0,
      });
      continue;
    }

    // 7. Mudaf -> Mudaf Ilayh (مضاف ← مضاف إليه)
    const currCanBeMudaf =
      curr.pos === 'ism' &&
      !curr.hasDeterminer &&
      !curr.isIndefiniteTagged &&
      !curr.hasSuffixPronoun &&
      !curr.isProperNoun &&
      !curr.isPronoun &&
      !curr.isRelative &&
      !curr.isDemonstrative &&
      !curr.isAdjective;

    const nextCanBeMudafIlayh =
      next.pos === 'ism' &&
      !next.hasPrefixPrep &&
      !next.isAdjective &&
      (next.irab === 'jarr' || next.isRelative || next.isDemonstrative) &&
      !next.segments.some((s) => s.isPrefix && s.rawFeatures.includes('CONJ'));

    if (currCanBeMudaf && nextCanBeMudafIlayh) {
      links.push({
        fromPosition: curr.wordIndex,
        toPosition: next.wordIndex,
        labelArabic: 'مضاف ← مضاف إليه',
        labelEnglish: 'Idafah (Possession)',
        tone: 'emerald',
        explanation: `${curr.fullText} (no Al- or tanwin) is possessed by genitive ${next.fullText}.`,
      });
      groups.push({
        positions: [curr.wordIndex, next.wordIndex],
        labelArabic: 'مركب إضافي',
        labelEnglish: 'Idafah Phrase',
        tone: 'emerald',
        level: 0,
      });
    }
  }

  return { links, groups };
}

export function extractQuranVerseKey(verse: VerseBlockData): {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
} | null {
  if (verse.surahNumber && verse.ayahNumber) {
    return {
      verseKey: `${verse.surahNumber}:${verse.ayahNumber}`,
      surahNumber: verse.surahNumber,
      ayahNumber: verse.ayahNumber,
    };
  }
  const m = verse.verseKey.trim().match(/^(\d{1,3}):(\d{1,3})$/);
  if (!m) return null;
  const surahNumber = Number(m[1]);
  const ayahNumber = Number(m[2]);
  if (surahNumber < 1 || surahNumber > 114 || ayahNumber < 1) return null;
  return { verseKey: `${surahNumber}:${ayahNumber}`, surahNumber, ayahNumber };
}

export async function getVerseCorpusAnalysis(
  surahNumber: number,
  ayahNumber: number,
  onStatus?: (status: CorpusLoadStatus) => void
): Promise<CorpusVerseAnalysis> {
  const verseKey = `${surahNumber}:${ayahNumber}`;
  const cached = parsedVerseCache.get(verseKey);
  if (cached) {
    onStatus?.('ready');
    return cached;
  }

  const index = await ensureCorpusLoaded(onStatus);
  const lines = index.get(verseKey);
  if (!lines || lines.length === 0) {
    throw new Error(`No corpus entry found for verse ${verseKey}`);
  }

  // Group raw segments by 1-based word index
  const byWord = new Map<number, ParsedRawSegment[]>();
  for (const line of lines) {
    const parsed = parseRawLine(line);
    if (!parsed) continue;
    const arr = byWord.get(parsed.wordIndex);
    if (arr) arr.push(parsed);
    else byWord.set(parsed.wordIndex, [parsed]);
  }

  const sortedWordIndices = Array.from(byWord.keys()).sort((a, b) => a - b);
  const words = sortedWordIndices.map((idx) => {
    const segs = byWord.get(idx)!.sort((a, b) => a.segIndex - b.segIndex);
    return buildWordAnalysis(verseKey, idx, segs);
  });

  const { links, groups } = detectSyntaxRelations(words);

  const analysis: CorpusVerseAnalysis = {
    verseKey,
    surahNumber,
    ayahNumber,
    words,
    detectedLinks: links,
    detectedGroups: groups,
    sourceLabel: 'Quranic Arabic Corpus (University of Leeds)',
  };

  parsedVerseCache.set(verseKey, analysis);
  return analysis;
}

// --- Comparison Engine ---

function normalizeRootForCompare(root?: string): string {
  if (!root) return '';
  return root
    .replace(/[\s\-·،,._]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

export function compareVerseWithCorpus(
  verse: VerseBlockData,
  corpus: CorpusVerseAnalysis
): VerseComparisonSummary {
  let matchedCount = 0;
  let mismatchCount = 0;
  let missingCount = 0;
  let totalChecks = 0;

  const words: WordComparisonResult[] = verse.words.map((userWord, idx) => {
    const corpusWord =
      corpus.words.find((cw) => cw.wordIndex === userWord.position) ||
      corpus.words[idx] ||
      null;

    const userPosList = getWordPosList(userWord);

    if (!corpusWord) {
      return {
        wordId: userWord.id,
        position: userWord.position,
        userText: userWord.text,
        corpusWord: null,
        posStatus: 'na',
        irabStatus: 'na',
        rootStatus: 'na',
        morphemeStatus: 'na',
        userPos: userPosList[0] ?? null,
        userPosList,
        userIrab: userWord.irab,
        userRoot: userWord.sarf?.root,
        userMorphemeCount: userWord.morphemes?.length || 1,
        corpusMorphemeCount: 1,
      };
    }

    // 1. POS check (multi-select set comparison)
    totalChecks++;
    let posStatus: FieldCompareStatus;
    if (userPosList.length === 0) {
      posStatus = 'missing';
      missingCount++;
    } else if (
      userPosList.length === corpusWord.posList.length &&
      userPosList.every((p) => corpusWord.posList.includes(p))
    ) {
      posStatus = 'match';
      matchedCount++;
    } else {
      posStatus = 'mismatch';
      mismatchCount++;
    }

    // 2. I'rab check
    let irabStatus: FieldCompareStatus = 'na';
    if (corpusWord.irab) {
      totalChecks++;
      if (!userWord.irab) {
        irabStatus = 'missing';
        missingCount++;
      } else if (userWord.irab === corpusWord.irab) {
        irabStatus = 'match';
        matchedCount++;
      } else {
        irabStatus = 'mismatch';
        mismatchCount++;
      }
    }

    // 3. Root check (only when corpus has a root)
    let rootStatus: FieldCompareStatus = 'na';
    if (corpusWord.root) {
      totalChecks++;
      const uNorm = normalizeRootForCompare(userWord.sarf?.root);
      const cNorm = normalizeRootForCompare(corpusWord.root);
      if (!uNorm) {
        rootStatus = 'missing';
        missingCount++;
      } else if (uNorm === cNorm) {
        rootStatus = 'match';
        matchedCount++;
      } else {
        rootStatus = 'mismatch';
        mismatchCount++;
      }
    }

    // 4. Morpheme split check (only when corpus splits the word into > 1 clitic)
    const corpusMorphemeCount = corpusWord.cardMorphemes?.length || 1;
    const userMorphemeCount = userWord.morphemes?.length || 1;
    let morphemeStatus: FieldCompareStatus = 'na';
    if (corpusMorphemeCount > 1) {
      totalChecks++;
      if (userMorphemeCount <= 1) {
        morphemeStatus = 'missing';
        missingCount++;
      } else if (userMorphemeCount === corpusMorphemeCount) {
        morphemeStatus = 'match';
        matchedCount++;
      } else {
        morphemeStatus = 'mismatch';
        mismatchCount++;
      }
    }

    return {
      wordId: userWord.id,
      position: userWord.position,
      userText: userWord.text,
      corpusWord,
      posStatus,
      irabStatus,
      rootStatus,
      morphemeStatus,
      userPos: userPosList[0] ?? null,
      userPosList,
      userIrab: userWord.irab,
      userRoot: userWord.sarf?.root,
      userMorphemeCount,
      corpusMorphemeCount,
    };
  });

  const attemptedCount = matchedCount + mismatchCount;
  const accuracyPct = attemptedCount > 0 ? Math.round((matchedCount / attemptedCount) * 100) : 0;
  const completionPct = totalChecks > 0 ? Math.round((attemptedCount / totalChecks) * 100) : 0;

  return {
    words,
    matchedCount,
    mismatchCount,
    missingCount,
    totalChecks,
    attemptedCount,
    accuracyPct,
    completionPct,
  };
}

// --- Apply Helpers (produces updated VerseBlockData ready for Undo-backed canvas update) ---

export function applyCorpusWordToWordItem(
  word: WordItem,
  cw: CorpusWordAnalysis,
  mode: 'replace' | 'fill-missing'
): WordItem {
  if (mode === 'fill-missing') {
    const existingPosList = getWordPosList(word);
    const mergedTags = [...word.tags];
    for (const ct of cw.tags) {
      if (!mergedTags.some((t) => t.arabic === ct.arabic)) {
        mergedTags.push({ ...ct, id: `${ct.id}-${Date.now()}` });
      }
    }
    return {
      ...word,
      pos: existingPosList.length > 0 ? existingPosList[0] : cw.pos,
      posList: existingPosList.length > 0 ? existingPosList : cw.posList,
      irab: word.irab ?? cw.irab,
      morphemes: word.morphemes && word.morphemes.length > 1 ? word.morphemes : cw.cardMorphemes,
      tags: word.tags.length > 0 ? word.tags : mergedTags,
      sarf: {
        root: word.sarf?.root || cw.sarf.root,
        form: word.sarf?.form || cw.sarf.form,
        pattern: word.sarf?.pattern || cw.sarf.pattern,
        morphologyType: word.sarf?.morphologyType || cw.sarf.morphologyType,
        impliedPronoun: word.sarf?.impliedPronoun || cw.sarf.impliedPronoun,
      },
    };
  }

  // Replace mode: keep user translations, audio, and personal notes intact while applying scholarly analysis
  return {
    ...word,
    pos: cw.pos,
    posList: cw.posList,
    irab: cw.irab,
    morphemes: cw.cardMorphemes,
    tags: cw.tags.map((t) => ({ ...t, id: `${t.id}-${Date.now()}` })),
    sarf: Object.keys(cw.sarf).length > 0 ? { ...cw.sarf } : undefined,
  };
}

export function applyCorpusToVerseBlock(
  verse: VerseBlockData,
  corpus: CorpusVerseAnalysis,
  mode: 'replace' | 'fill-missing'
): VerseBlockData {
  const posToWordId = new Map<number, string>();
  const updatedWords = verse.words.map((w, idx) => {
    const cw = corpus.words.find((c) => c.wordIndex === w.position) || corpus.words[idx];
    posToWordId.set(w.position, w.id);
    if (!cw) return w;
    posToWordId.set(cw.wordIndex, w.id);
    return applyCorpusWordToWordItem(w, cw, mode);
  });

  const stamp = Date.now();
  const generatedLinks: SyntaxLink[] = [];
  for (let i = 0; i < corpus.detectedLinks.length; i++) {
    const dl = corpus.detectedLinks[i];
    const fromWordId = posToWordId.get(dl.fromPosition);
    const toWordId = posToWordId.get(dl.toPosition);
    if (!fromWordId || !toWordId) continue;
    generatedLinks.push({
      id: `clnk-${verse.id}-${i}-${stamp}`,
      fromWordId,
      toWordId,
      labelArabic: dl.labelArabic,
      labelEnglish: dl.labelEnglish,
      tone: dl.tone,
      note: dl.explanation,
    });
  }

  let generatedGroups: PhraseGroup[] = [];
  const wordIndexById = new Map<string, number>();
  updatedWords.forEach((w, idx) => wordIndexById.set(w.id, idx));
  const fullWordIds = updatedWords.map((w) => w.id);
  const seenSpanKeys = new Set<string>();

  for (let i = 0; i < corpus.detectedGroups.length; i++) {
    const dg = corpus.detectedGroups[i];
    const wordIds = dg.positions
      .map((p) => posToWordId.get(p))
      .filter((id): id is string => Boolean(id));
    if (wordIds.length < 2) continue;
    const indices = wordIds
      .map((id) => wordIndexById.get(id))
      .filter((idx): idx is number => idx !== undefined)
      .sort((a, b) => a - b);
    if (indices.length < 2) continue;
    const lo = indices[0];
    const hi = indices[indices.length - 1];
    const sig = `${lo}:${hi}`;
    if (seenSpanKeys.has(sig)) continue;
    seenSpanKeys.add(sig);
    generatedGroups.push({
      id: `cgrp-${verse.id}-${i}-${stamp}`,
      wordIds: fullWordIds.slice(lo, hi + 1),
      labelArabic: dg.labelArabic,
      labelEnglish: dg.labelEnglish,
      tone: dg.tone,
      level: dg.level,
    });
  }

  // Build full 3-level nested brackets when applying morphology analysis (e.g., 9:92–9:129 or Reference tab)
  if (updatedWords.length >= 2) {
    const hasLevel0 = generatedGroups.some((g) => g.level === 0);
    if (!hasLevel0 && generatedLinks.length > 0) {
      for (const lnk of generatedLinks) {
        const fIdx = wordIndexById.get(lnk.fromWordId);
        const tIdx = wordIndexById.get(lnk.toWordId);
        if (fIdx === undefined || tIdx === undefined) continue;
        const lo = Math.min(fIdx, tIdx);
        const hi = Math.max(fIdx, tIdx);
        if (hi - lo === 1 && !seenSpanKeys.has(`${lo}:${hi}`)) {
          seenSpanKeys.add(`${lo}:${hi}`);
          generatedGroups.push({
            id: `cgrp-${verse.id}-l0-${stamp}-${generatedGroups.length}`,
            wordIds: fullWordIds.slice(lo, hi + 1),
            labelArabic: lnk.labelArabic.includes('مجرور') ? 'جار ومجرور' : 'مركب جزئي',
            labelEnglish: lnk.labelArabic.includes('مجرور') ? 'Prepositional Phrase' : 'Inner Phrase',
            tone: lnk.tone,
            level: 0,
          });
          if (generatedGroups.length >= 2) break;
        }
      }
    }

    const hasFullVerse = generatedGroups.some((g) => g.wordIds.length >= updatedWords.length);
    if (!hasFullVerse) {
      const firstPos = corpus.words[0]?.pos;
      const isVerbal = firstPos === 'fil';
      generatedGroups.push({
        id: `cgrp-${verse.id}-root-${stamp}`,
        wordIds: fullWordIds,
        labelArabic: isVerbal ? 'جملة فعلية' : 'جملة اسمية',
        labelEnglish: isVerbal ? 'VS · Verbal Sentence' : 'NS · Nominal Sentence',
        tone: isVerbal ? 'amber' : 'sky',
        level: 2,
      });
    }

    generatedGroups = normalizeBracketNestingLevels(generatedGroups, fullWordIds);

    // Promote or add a Level-1 clause bracket when only Level 0 + Level 2 are present
    const levelsNow = new Set(generatedGroups.map((g) => g.level));
    if (updatedWords.length >= 3 && levelsNow.has(0) && levelsNow.has(2) && !levelsNow.has(1)) {
      const inner = generatedGroups
        .filter((g) => g.level === 0 && g.wordIds.length < updatedWords.length)
        .sort((a, b) => b.wordIds.length - a.wordIds.length)[0];
      if (inner) {
        if (inner.wordIds.length >= 3) {
          generatedGroups = generatedGroups.map((g) =>
            g.id === inner.id ? { ...g, level: 1 } : g
          );
        } else {
          const iStart = wordIndexById.get(inner.wordIds[0]) ?? 0;
          const iEnd = wordIndexById.get(inner.wordIds[inner.wordIds.length - 1]) ?? 0;
          const cStart = iStart > 0 ? iStart - 1 : iStart;
          const cEnd = iStart > 0 ? iEnd : Math.min(updatedWords.length - 1, iEnd + 1);
          if (cEnd > cStart && cEnd - cStart + 1 < updatedWords.length) {
            generatedGroups.push({
              id: `cgrp-${verse.id}-clause-${stamp}`,
              wordIds: fullWordIds.slice(cStart, cEnd + 1),
              labelArabic: 'جملة فرعية',
              labelEnglish: 'Clause',
              tone: 'violet',
              level: 1,
            });
          }
        }
        generatedGroups = normalizeBracketNestingLevels(generatedGroups, fullWordIds);
      }
    }
  }

  if (mode === 'fill-missing') {
    const mergedLinks = [...verse.links];
    for (const gl of generatedLinks) {
      const dup = mergedLinks.some(
        (l) => l.fromWordId === gl.fromWordId && l.toWordId === gl.toWordId
      );
      if (!dup) mergedLinks.push(gl);
    }
    const mergedGroups = [...(verse.groups || [])];
    for (const gg of generatedGroups) {
      const sig = gg.wordIds.join(',');
      const dup = mergedGroups.some((g) => g.wordIds.join(',') === sig);
      if (!dup) mergedGroups.push(gg);
    }
    return {
      ...verse,
      words: updatedWords,
      links: mergedLinks,
      groups: mergedGroups,
    };
  }

  return {
    ...verse,
    words: updatedWords,
    links: generatedLinks,
    groups: generatedGroups,
  };
}
