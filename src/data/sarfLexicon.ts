import { SarfInfo } from '../types/tarkeeb';

export interface VerbFormOption {
  id: string;
  label: string;
  arabic: string;
  nuance: string;
}

export const VERB_FORMS: VerbFormOption[] = [
  { id: 'I', label: 'Form I', arabic: 'فَعَلَ', nuance: 'Base triliteral verb' },
  { id: 'II', label: 'Form II', arabic: 'فَعَّلَ', nuance: 'Intensive or causative' },
  { id: 'III', label: 'Form III', arabic: 'فَاعَلَ', nuance: 'Mutual or associative action' },
  { id: 'IV', label: 'Form IV', arabic: 'أَفْعَلَ', nuance: 'Causative / transitive' },
  { id: 'V', label: 'Form V', arabic: 'تَفَعَّلَ', nuance: 'Reflexive of Form II' },
  { id: 'VI', label: 'Form VI', arabic: 'تَفَاعَلَ', nuance: 'Reciprocal / mutual' },
  { id: 'VII', label: 'Form VII', arabic: 'انْفَعَلَ', nuance: 'Passive / reflexive' },
  { id: 'VIII', label: 'Form VIII', arabic: 'افْتَعَلَ', nuance: 'Reflexive / effortful' },
  { id: 'IX', label: 'Form IX', arabic: 'افْعَلَّ', nuance: 'Colors or physical traits' },
  { id: 'X', label: 'Form X', arabic: 'اسْتَفْعَلَ', nuance: 'Seeking, considering, or requesting' },
];

export const MORPHOLOGY_TYPES = [
  'فعل ماضٍ · Past Verb',
  'فعل مضارع · Present Verb',
  'فعل أمر · Imperative Verb',
  'مبني للمجهول · Passive Verb',
  'اسم فاعل · Active Participle',
  'اسم مفعول · Passive Participle',
  'مصدر · Verbal Noun',
  'صفة مشبهة · Resembling Adjective',
  'اسم تفضيل · Comparative/Superlative',
  'اسم جامد · Solid Noun',
  'جمع تكسير · Broken Plural',
  'جمع مذكر سالم · Sound Masc. Plural',
  'جمع مؤنث سالم · Sound Fem. Plural',
  'ضمير · Pronoun',
  'اسم إشارة · Demonstrative',
  'اسم موصول · Relative Pronoun',
  'حرف · Particle',
];

export const IMPLIED_PRONOUNS = [
  'هُوَ (He / It)',
  'هِيَ (She / It)',
  'أَنْتَ (You · sg)',
  'أَنَا (I)',
  'نَحْنُ (We)',
];

/**
 * Normalizes diacritized Arabic text for resilient dictionary lookup across Uthmani & Imlai spellings.
 */
function normalizeArabicLookup(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

const BUILTIN_SARF_ENTRIES: Record<string, SarfInfo> = {
  // Surah Al-Qasas 28:2–6
  تلك: { morphologyType: 'اسم إشارة · Demonstrative', pattern: 'تِلْكَ' },
  ايات: { root: 'أ ي ي', morphologyType: 'جمع مؤنث سالم · Sound Fem. Plural', pattern: 'فَعَلَات' },
  الكتاب: { root: 'ك ت ب', morphologyType: 'مصدر · Verbal Noun', pattern: 'الْفِعَال' },
  المبين: { root: 'ب ي ن', form: 'Form IV · أَفْعَلَ', morphologyType: 'اسم فاعل · Active Participle', pattern: 'الْمُفْعِل' },
  نتلو: { root: 'ت ل و', form: 'Form I · فَعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'نَفْعُلُ', impliedPronoun: 'نَحْنُ (We)' },
  عليك: { morphologyType: 'حرف · Particle', pattern: 'عَلَى + كَ' },
  من: { morphologyType: 'حرف · Particle', pattern: 'حرف جر' },
  نبا: { root: 'ن ب أ', morphologyType: 'اسم جامد · Solid Noun', pattern: 'فَعَل' },
  بالحق: { root: 'ح ق ق', morphologyType: 'مصدر · Verbal Noun', pattern: 'بِ + الْفَعْل' },
  لقوم: { root: 'ق و م', morphologyType: 'اسم جامد · Solid Noun', pattern: 'لِ + فَعْل' },
  يؤمنون: { root: 'أ م ن', form: 'Form IV · أَفْعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'يُفْعِلُونَ' },
  ان: { morphologyType: 'حرف · Particle', pattern: 'حرف نصب / توكيد' },
  علا: { root: 'ع ل و', form: 'Form I · فَعَلَ', morphologyType: 'فعل ماضٍ · Past Verb', pattern: 'فَعَلَ', impliedPronoun: 'هُوَ (He / It)' },
  في: { morphologyType: 'حرف · Particle', pattern: 'حرف جر' },
  الارض: { root: 'أ ر ض', morphologyType: 'اسم جامد · Solid Noun', pattern: 'الْفَعْل' },
  وجعل: { root: 'ج ع ل', form: 'Form I · فَعَلَ', morphologyType: 'فعل ماضٍ · Past Verb', pattern: 'وَ + فَعَلَ', impliedPronoun: 'هُوَ (He / It)' },
  اهلها: { root: 'أ ه ل', morphologyType: 'اسم جامد · Solid Noun', pattern: 'فَعْل + هَا' },
  شيعا: { root: 'ش ي ع', morphologyType: 'جمع تكسير · Broken Plural', pattern: 'فِعَل' },
  ونريد: { root: 'ر و د', form: 'Form IV · أَفْعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'وَ + نُفْعِلُ', impliedPronoun: 'نَحْنُ (We)' },
  نمن: { root: 'م ن ن', form: 'Form I · فَعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'نَفْعُلَ', impliedPronoun: 'نَحْنُ (We)' },
  علي: { morphologyType: 'حرف · Particle', pattern: 'حرف جر' },
  الذين: { morphologyType: 'اسم موصول · Relative Pronoun', pattern: 'مبني على الفتح' },
  استضعفوا: { root: 'ض ع ف', form: 'Form X · اسْتَفْعَلَ', morphologyType: 'مبني للمجهول · Passive Verb', pattern: 'اسْتُفْعِلُوا' },
  ونجعلهم: { root: 'ج ع ل', form: 'Form I · فَعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'وَ + نَفْعَلَ + هُمْ', impliedPronoun: 'نَحْنُ (We)' },
  ائمة: { root: 'أ م م', morphologyType: 'جمع تكسير · Broken Plural', pattern: 'أَفْعِلَة' },
  الوارثين: { root: 'و ر ث', form: 'Form I · فَعَلَ', morphologyType: 'اسم فاعل · Active Participle', pattern: 'الْفَاعِلِينَ' },
  ونمكن: { root: 'م ك ن', form: 'Form II · فَعَّلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'وَ + نُفَعِّلَ', impliedPronoun: 'نَحْنُ (We)' },
  لهم: { morphologyType: 'حرف · Particle', pattern: 'لَ + هُمْ' },
  ونري: { root: 'ر أ ي', form: 'Form IV · أَفْعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'وَ + نُفْعِلَ', impliedPronoun: 'نَحْنُ (We)' },
  وجنودهما: { root: 'ج ن د', morphologyType: 'جمع تكسير · Broken Plural', pattern: 'وَ + فُعُول + هُمَا' },
  منهم: { morphologyType: 'حرف · Particle', pattern: 'مِنْ + هُمْ' },
  ما: { morphologyType: 'اسم موصول · Relative Pronoun', pattern: 'مبني على السكون' },
  كانوا: { root: 'ك و ن', form: 'Form I · فَعَلَ', morphologyType: 'فعل ماضٍ · Past Verb', pattern: 'فَعَلُوا' },
  يحذرون: { root: 'ح ذ ر', form: 'Form I · فَعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'يَفْعَلُونَ' },

  // Surah Al-Fatihah 1:1–7 & Ayat al-Kursi common words
  بسم: { root: 'س م و', morphologyType: 'اسم جامد · Solid Noun', pattern: 'بِ + اسْم' },
  الله: { root: 'أ ل ه', morphologyType: 'اسم جامد · Solid Noun', pattern: 'لفظ الجلالة' },
  لله: { root: 'أ ل ه', morphologyType: 'اسم جامد · Solid Noun', pattern: 'لِ + لفظ الجلالة' },
  الرحمن: { root: 'ر ح م', morphologyType: 'صفة مشبهة · Resembling Adjective', pattern: 'الْفَعْلَان' },
  الرحيم: { root: 'ر ح م', morphologyType: 'صفة مشبهة · Resembling Adjective', pattern: 'الْفَعِيل' },
  الحمد: { root: 'ح م د', morphologyType: 'مصدر · Verbal Noun', pattern: 'الْفَعْل' },
  رب: { root: 'ر ب ب', morphologyType: 'اسم جامد · Solid Noun', pattern: 'فَعْل' },
  العالمين: { root: 'ع ل م', morphologyType: 'جمع مذكر سالم · Sound Masc. Plural', pattern: 'الْفَاعَلِينَ' },
  مالك: { root: 'م ل ك', form: 'Form I · فَعَلَ', morphologyType: 'اسم فاعل · Active Participle', pattern: 'فَاعِل' },
  يوم: { root: 'ي و م', morphologyType: 'اسم جامد · Solid Noun', pattern: 'فَعْل' },
  الدين: { root: 'د ي ن', morphologyType: 'مصدر · Verbal Noun', pattern: 'الْفِعْل' },
  اياك: { morphologyType: 'ضمير · Pronoun', pattern: 'ضمير نصب منفصل' },
  واياك: { morphologyType: 'ضمير · Pronoun', pattern: 'وَ + ضمير نصب منفصل' },
  نعبد: { root: 'ع ب د', form: 'Form I · فَعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'نَفْعُلُ', impliedPronoun: 'نَحْنُ (We)' },
  نستعين: { root: 'ع و ن', form: 'Form X · اسْتَفْعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'نَسْتَفْعِلُ', impliedPronoun: 'نَحْنُ (We)' },
  اهدنا: { root: 'ه د ي', form: 'Form I · فَعَلَ', morphologyType: 'فعل أمر · Imperative Verb', pattern: 'افْعِ + نَا', impliedPronoun: 'أَنْتَ (You · sg)' },
  الصراط: { root: 'ص ر ط', morphologyType: 'اسم جامد · Solid Noun', pattern: 'الْفِعَال' },
  المستقيم: { root: 'ق و م', form: 'Form X · اسْتَفْعَلَ', morphologyType: 'اسم فاعل · Active Participle', pattern: 'الْمُسْتَفْعِل' },
  الحي: { root: 'ح ي ي', morphologyType: 'صفة مشبهة · Resembling Adjective', pattern: 'الْفَعْل' },
  القيوم: { root: 'ق و م', morphologyType: 'صفة مشبهة · Resembling Adjective', pattern: 'الْفَيْعُول' },
  السماوات: { root: 'س م و', morphologyType: 'جمع مؤنث سالم · Sound Fem. Plural', pattern: 'الْفَعَالَات' },
  يعلم: { root: 'ع ل م', form: 'Form I · فَعَلَ', morphologyType: 'فعل مضارع · Present Verb', pattern: 'يَفْعَلُ', impliedPronoun: 'هُوَ (He / It)' },
  العلي: { root: 'ع ل و', morphologyType: 'صفة مشبهة · Resembling Adjective', pattern: 'الْفَعِيل' },
  العظيم: { root: 'ع ظ م', morphologyType: 'صفة مشبهة · Resembling Adjective', pattern: 'الْفَعِيل' },
};

/**
 * Returns suggested built-in Sarf morphology data for a Quranic Arabic word if available.
 */
export function lookupBuiltinSarf(wordText: string): SarfInfo | undefined {
  const norm = normalizeArabicLookup(wordText);
  return BUILTIN_SARF_ENTRIES[norm];
}
