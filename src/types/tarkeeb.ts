export type PartOfSpeech = 'ism' | 'fil' | 'harf';

export type IrabCase = 'raf' | 'nasb' | 'jarr' | 'jazm' | 'mabni';

export type RoleCategory = 'nominal' | 'verbal' | 'phrase' | 'particle' | 'custom';

export interface AnalysisTag {
  id: string;
  arabic: string;
  english: string;
  category: RoleCategory;
}

export interface Morpheme {
  id: string;
  text: string;
  pos: PartOfSpeech | null;
  roleArabic?: string;
  roleEnglish?: string;
}

export interface SarfInfo {
  root?: string;
  form?: string;
  pattern?: string;
  morphologyType?: string;
  impliedPronoun?: string;
}

export const POS_ORDER: PartOfSpeech[] = ['fil', 'ism', 'harf'];

export interface WordItem {
  id: string;
  position: number;
  text: string;
  transliteration?: string;
  fetchedTranslation?: string;
  customTranslation?: string;
  showTranslation?: boolean;
  audioUrl?: string;
  pos: PartOfSpeech | null;
  posList?: PartOfSpeech[];
  irab: IrabCase | null;
  tags: AnalysisTag[];
  notes: string;
  morphemes?: Morpheme[];
  sarf?: SarfInfo;
}

export function getWordPosList(word: Pick<WordItem, 'pos' | 'posList'>): PartOfSpeech[] {
  if (Array.isArray(word.posList)) {
    return POS_ORDER.filter((p) => word.posList!.includes(p));
  }
  return word.pos ? [word.pos] : [];
}

export function togglePosInList(current: PartOfSpeech[], pos: PartOfSpeech): PartOfSpeech[] {
  const exists = current.includes(pos);
  const next = exists ? current.filter((p) => p !== pos) : [...current, pos];
  return POS_ORDER.filter((p) => next.includes(p));
}

export type RelationTone = 'emerald' | 'amber' | 'sky' | 'teal' | 'rose' | 'violet';

export interface SyntaxLink {
  id: string;
  fromWordId: string;
  toWordId: string;
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  note?: string;
}

export interface PhraseGroup {
  id: string;
  wordIds: string[];
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  level: number; // 0 = inner phrase, 1 = clause, 2 = full sentence
  note?: string;
}

export interface VerseBlockData {
  id: string;
  verseKey: string; // e.g., "28:5" or "Custom 1"
  surahNumber?: number;
  ayahNumber?: number;
  fullText: string;
  translationText?: string;
  audioUrl?: string;
  collapsed: boolean;
  showFullVerse?: boolean;
  words: WordItem[];
  links: SyntaxLink[];
  groups?: PhraseGroup[];
}

export interface CanvasPreferences {
  columns: 2 | 3 | 4;
  showArrows: boolean;
  showTranslations: boolean;
  showTags: boolean;
  showGroups?: boolean;
  zoom?: number;
  fitMode?: boolean;
}

export interface TarkeebCanvas {
  id: string;
  title: string;
  surahNumber?: number;
  surahNameArabic?: string;
  surahNameEnglish?: string;
  createdAt: string;
  updatedAt: string;
  preferences: CanvasPreferences;
  verses: VerseBlockData[];
}

export interface SurahMeta {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  meaning: string;
  versesCount: number;
}

export type AppView = 'workspace' | 'canvases' | 'guide';
