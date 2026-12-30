import { VerseBlockData, WordItem } from '../types/tarkeeb';

const QURAN_API_BASE = 'https://api.quran.com/api/v4';
const AUDIO_CDN_BASE = 'https://audio.qurancdn.com/';
const VERSE_AUDIO_CDN = 'https://verses.quran.com/';

interface QuranApiWord {
  id: number;
  position: number;
  char_type_name: 'word' | 'end' | string;
  text_uthmani?: string;
  text?: string;
  audio_url?: string | null;
  translation?: { text?: string };
  transliteration?: { text?: string };
}

interface QuranApiVerse {
  id: number;
  verse_key: string;
  verse_number: number;
  text_uthmani?: string;
  words?: QuranApiWord[];
  translations?: { text?: string }[];
  audio?: { url?: string };
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveWordAudioUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${AUDIO_CDN_BASE}${url.replace(/^\/+/, '')}`;
}

function resolveVerseAudioUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  return `${VERSE_AUDIO_CDN}${url.replace(/^\/+/, '')}`;
}

function mapApiVerseToBlock(v: QuranApiVerse): VerseBlockData {
  const [surahStr, ayahStr] = v.verse_key.split(':');
  const surahNumber = Number(surahStr) || undefined;
  const ayahNumber = Number(ayahStr) || v.verse_number;

  const words: WordItem[] = (v.words || [])
    .filter((w) => w.char_type_name === 'word')
    .map((w, idx) => ({
      id: `w-${v.verse_key.replace(':', '-')}-${w.position || idx + 1}-${Math.random().toString(36).slice(2, 5)}`,
      position: idx + 1,
      text: w.text_uthmani || w.text || '',
      transliteration: w.transliteration?.text || undefined,
      fetchedTranslation: w.translation?.text || undefined,
      audioUrl: resolveWordAudioUrl(w.audio_url),
      pos: null,
      irab: null,
      tags: [],
      notes: '',
    }));

  const translationText = v.translations?.[0]?.text
    ? stripHtmlTags(v.translations[0].text)
    : undefined;

  return {
    id: `v-${v.verse_key.replace(':', '-')}-${Math.random().toString(36).slice(2, 6)}`,
    verseKey: v.verse_key,
    surahNumber,
    ayahNumber,
    fullText: v.text_uthmani || words.map((w) => w.text).join(' '),
    translationText,
    audioUrl: resolveVerseAudioUrl(v.audio?.url),
    collapsed: false,
    showFullVerse: false,
    words,
    links: [],
  };
}

/**
 * Fetches a range of verses from a Surah using Quran.com API v4 with word-by-word Uthmani script,
 * English word translations, verse translation (Sahih International 20), and audio URLs.
 */
export async function fetchSurahVerses(
  chapterNumber: number,
  fromAyah: number,
  toAyah: number
): Promise<VerseBlockData[]> {
  const start = Math.max(1, Math.min(fromAyah, toAyah));
  const end = Math.max(start, toAyah);
  const perPage = 50;
  const startPage = Math.floor((start - 1) / perPage) + 1;
  const endPage = Math.floor((end - 1) / perPage) + 1;

  const collected: VerseBlockData[] = [];

  for (let page = startPage; page <= endPage; page++) {
    const params = new URLSearchParams({
      words: 'true',
      fields: 'text_uthmani',
      word_fields: 'text_uthmani,audio_url,location',
      translations: '20',
      audio: '7',
      per_page: String(perPage),
      page: String(page),
    });

    const response = await fetch(
      `${QURAN_API_BASE}/verses/by_chapter/${chapterNumber}?${params.toString()}`,
      { headers: { Accept: 'application/json' } }
    );

    if (!response.ok) {
      throw new Error(`Could not fetch Surah ${chapterNumber} (HTTP ${response.status}).`);
    }

    const data = (await response.json()) as { verses?: QuranApiVerse[] };
    const pageVerses = (data.verses || [])
      .filter((v) => v.verse_number >= start && v.verse_number <= end)
      .map(mapApiVerseToBlock);

    collected.push(...pageVerses);
  }

  if (collected.length === 0) {
    throw new Error(`No verses found for ${chapterNumber}:${start}-${end}.`);
  }

  return collected;
}

/**
 * Fetches a single verse by verse key (e.g., "2:255" or "28:5").
 */
export async function fetchSingleVerse(verseKey: string): Promise<VerseBlockData> {
  const cleanKey = verseKey.trim();
  const params = new URLSearchParams({
    words: 'true',
    fields: 'text_uthmani',
    word_fields: 'text_uthmani,audio_url,location',
    translations: '20',
    audio: '7',
  });

  const response = await fetch(
    `${QURAN_API_BASE}/verses/by_key/${encodeURIComponent(cleanKey)}?${params.toString()}`,
    { headers: { Accept: 'application/json' } }
  );

  if (!response.ok) {
    throw new Error(`Could not find verse "${cleanKey}". Check Surah:Ayah format (e.g. 2:255).`);
  }

  const data = (await response.json()) as { verse?: QuranApiVerse };
  if (!data.verse) {
    throw new Error(`Verse "${cleanKey}" returned empty data.`);
  }

  return mapApiVerseToBlock(data.verse);
}

/**
 * Parses custom pasted Arabic text (single line or multi-line verses) into VerseBlockData cards.
 */
export function buildCustomVersesFromText(rawText: string, labelPrefix = 'Custom'): VerseBlockData[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line, lineIdx) => {
    const tokens = line
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const words: WordItem[] = tokens.map((token, idx) => ({
      id: `custom-w-${Date.now()}-${lineIdx}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      position: idx + 1,
      text: token,
      pos: null,
      irab: null,
      tags: [],
      notes: '',
    }));

    return {
      id: `custom-v-${Date.now()}-${lineIdx}-${Math.random().toString(36).slice(2, 5)}`,
      verseKey: lines.length === 1 ? labelPrefix : `${labelPrefix} ${lineIdx + 1}`,
      fullText: line,
      collapsed: false,
      showFullVerse: false,
      words,
      links: [],
    };
  });
}

/**
 * Shared single-channel HTML5 Audio playback manager so only one word or verse plays at a time.
 */
class AudioController {
  private audio: HTMLAudioElement | null = null;
  private activeId: string | null = null;
  private listeners = new Set<(playingId: string | null) => void>();

  subscribe(listener: (playingId: string | null) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn(this.activeId));
  }

  stop() {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
    this.activeId = null;
    this.emit();
  }

  async play(id: string, url?: string): Promise<boolean> {
    if (this.activeId === id) {
      this.stop();
      return true;
    }
    this.stop();
    if (!url) return false;

    try {
      const audio = new Audio(url);
      this.audio = audio;
      this.activeId = id;
      this.emit();

      audio.onended = () => {
        if (this.activeId === id) {
          this.activeId = null;
          this.audio = null;
          this.emit();
        }
      };

      audio.onerror = () => {
        if (this.activeId === id) {
          this.activeId = null;
          this.audio = null;
          this.emit();
        }
      };

      await audio.play();
      return true;
    } catch {
      this.stop();
      return false;
    }
  }
}

export const audioController = new AudioController();
