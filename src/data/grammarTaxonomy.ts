import { IrabCase, PartOfSpeech, RelationTone, RoleCategory } from '../types/tarkeeb';

export interface PosOption {
  id: PartOfSpeech;
  arabic: string;
  english: string;
  description: string;
}

export const POS_OPTIONS: PosOption[] = [
  {
    id: 'fil',
    arabic: 'فعل',
    english: "Fi'l · Verb",
    description: 'Action or state anchored to past, present/future, or command time.',
  },
  {
    id: 'ism',
    arabic: 'اسم',
    english: 'Ism · Noun',
    description: 'Person, place, thing, adjective, pronoun, verbal noun, or adverb.',
  },
  {
    id: 'harf',
    arabic: 'حرف',
    english: 'Harf · Particle',
    description: 'Preposition, conjunction, negation, or connector that links words.',
  },
];

export interface IrabOption {
  id: IrabCase;
  arabic: string;
  english: string;
  defaultSign: string;
  summary: string;
}

export const IRAB_OPTIONS: IrabOption[] = [
  {
    id: 'raf',
    arabic: 'مرفوع',
    english: "Raf' (Nominative)",
    defaultSign: 'ـُ / ـٌ / و / ا',
    summary: "Default state for Mubtada', Khabar, Fa'il, and unmodified Mudari' verbs.",
  },
  {
    id: 'nasb',
    arabic: 'منصوب',
    english: 'Nasb (Accusative)',
    defaultSign: 'ـَ / ـً / ي / ا',
    summary: "Used for Maf'ul bihi, Hal, Tamyiz, Ism Inna, and verbs after أن / لن.",
  },
  {
    id: 'jarr',
    arabic: 'مجرور',
    english: 'Jarr (Genitive)',
    defaultSign: 'ـِ / ـٍ / ي',
    summary: 'Nouns only: after a Harf Jarr (preposition) or as Mudaf Ilayh.',
  },
  {
    id: 'jazm',
    arabic: 'مجزوم',
    english: 'Jazm (Jussive)',
    defaultSign: 'ـْ / حذف النون',
    summary: "Present verbs only: after لم / لا الناهية or conditional particles.",
  },
  {
    id: 'mabni',
    arabic: 'مبني',
    english: 'Mabni (Fixed)',
    defaultSign: 'ثابت الآخر',
    summary: 'Fixed ending regardless of position (pronouns, Harf, past verbs, demonstratives).',
  },
];

export interface RolePreset {
  id: string;
  arabic: string;
  english: string;
  category: RoleCategory;
  hint: string;
}

export const ROLE_CATEGORIES: { id: RoleCategory; arabic: string; english: string }[] = [
  { id: 'nominal', arabic: 'الجملة الاسمية', english: 'Nominal Sentence' },
  { id: 'verbal', arabic: 'الجملة الفعلية', english: 'Verbal Sentence' },
  { id: 'phrase', arabic: 'المركبات والتوابع', english: 'Phrases & Modifiers' },
  { id: 'particle', arabic: 'الحروف والأدوات', english: 'Particles & Connectors' },
];

export const ROLE_PRESETS: RolePreset[] = [
  // Nominal Sentence
  { id: 'mubtada', arabic: 'مبتدأ', english: "Mubtada' (Subject)", category: 'nominal', hint: 'Starting noun of a nominal sentence (Raf).' },
  { id: 'khabar', arabic: 'خبر', english: 'Khabar (Predicate)', category: 'nominal', hint: 'Completes the meaning about the Mubtada.' },
  { id: 'ism-inna', arabic: 'اسم إنّ', english: 'Ism Inna', category: 'nominal', hint: 'Subject of Inna or its sisters (Nasb).' },
  { id: 'khabar-inna', arabic: 'خبر إنّ', english: 'Khabar Inna', category: 'nominal', hint: 'Predicate of Inna or its sisters (Raf).' },
  { id: 'ism-kana', arabic: 'اسم كان', english: 'Ism Kana', category: 'nominal', hint: 'Subject of Kana or its sisters (Raf).' },
  { id: 'khabar-kana', arabic: 'خبر كان', english: 'Khabar Kana', category: 'nominal', hint: 'Predicate of Kana or its sisters (Nasb).' },
  { id: 'khabar-muqaddam', arabic: 'خبر مقدم', english: 'Fronted Predicate', category: 'nominal', hint: 'Predicate placed ahead of the Mubtada.' },
  { id: 'mubtada-muakhkhar', arabic: 'مبتدأ مؤخر', english: 'Delayed Subject', category: 'nominal', hint: 'Subject positioned after a fronted predicate.' },

  // Verbal Sentence
  { id: 'fil-madi', arabic: 'فعل ماضٍ', english: 'Past Verb', category: 'verbal', hint: 'Completed action (Mabni).' },
  { id: 'fil-mudari', arabic: 'فعل مضارع', english: 'Present/Future Verb', category: 'verbal', hint: 'Ongoing or future action.' },
  { id: 'fil-amr', arabic: 'فعل أمر', english: 'Command Verb', category: 'verbal', hint: 'Imperative verb.' },
  { id: 'fil-majhul', arabic: 'فعل مبني للمجهول', english: 'Passive Verb', category: 'verbal', hint: 'Takes a Naib Fa’il instead of Fa’il.' },
  { id: 'fail', arabic: 'فاعل', english: "Fa'il (Doer)", category: 'verbal', hint: 'Performer of an active verb (Raf).' },
  { id: 'naib-fail', arabic: 'نائب فاعل', english: "Na'ib Fa'il (Deputy Doer)", category: 'verbal', hint: 'Subject of a passive verb (Raf).' },
  { id: 'maful-bihi', arabic: 'مفعول به', english: "Maf'ul Bihi (Direct Object)", category: 'verbal', hint: 'Recipient of the verb’s action (Nasb).' },
  { id: 'maful-bihi-2', arabic: 'مفعول به ثانٍ', english: 'Second Direct Object', category: 'verbal', hint: 'Second object of doubly-transitive verbs like جعل.' },
  { id: 'maful-fihi', arabic: 'مفعول فيه / ظرف', english: 'Adverb of Time/Place', category: 'verbal', hint: 'When or where the action happens (Nasb).' },
  { id: 'maful-mutlaq', arabic: 'مفعول مطلق', english: 'Cognate Accusative', category: 'verbal', hint: 'Masdar emphasizing or specifying the verb (Nasb).' },
  { id: 'maful-liajlihi', arabic: 'مفعول لأجله', english: 'Object of Purpose', category: 'verbal', hint: 'Reason why the action occurred (Nasb).' },
  { id: 'hal', arabic: 'حال', english: 'Hal (Circumstantial State)', category: 'verbal', hint: 'Condition of subject or object during the action (Nasb).' },
  { id: 'tamyiz', arabic: 'تمييز', english: 'Tamyiz (Specification)', category: 'verbal', hint: 'Clarifies an ambiguous noun or ratio (Nasb).' },
  { id: 'masdar-muawwal', arabic: 'مصدر مؤول', english: 'Interpreted Verbal Noun', category: 'verbal', hint: 'أن + verb acting together as a noun phrase.' },

  // Phrases & Modifiers
  { id: 'mudaf', arabic: 'مضاف', english: 'Mudaf (Possessed)', category: 'phrase', hint: 'First noun of Idafah; takes no Tanwin or ال.' },
  { id: 'mudaf-ilayh', arabic: 'مضاف إليه', english: 'Mudaf Ilayh (Possessor)', category: 'phrase', hint: 'Second noun of Idafah; always Jarr.' },
  { id: 'jar-majrur', arabic: 'جار ومجرور', english: 'Prepositional Phrase', category: 'phrase', hint: 'Preposition plus its genitive noun.' },
  { id: 'mutaalliq', arabic: 'متعلق بالفعل أو شبهه', english: "Muta'alliq (Attached Phrase)", category: 'phrase', hint: 'Jar-Majrur or Zarf linked to a verb or predicate.' },
  { id: 'mawsuf', arabic: 'موصوف', english: 'Mawsuf (Described Noun)', category: 'phrase', hint: 'Noun being described by a Sifah/Na’t.' },
  { id: 'sifah', arabic: 'صفة / نعت', english: "Sifah / Na't (Adjective)", category: 'phrase', hint: 'Matches Mawsuf in case, gender, number, definiteness.' },
  { id: 'badal', arabic: 'بدل', english: 'Badal (Appositive)', category: 'phrase', hint: 'Clarifying substitute noun matching case.' },
  { id: 'matuf', arabic: 'معطوف', english: "Ma'tuf (Conjoined)", category: 'phrase', hint: 'Joined to an earlier word via a conjunction.' },
  { id: 'ism-mawsul', arabic: 'اسم موصول', english: 'Relative Pronoun', category: 'phrase', hint: 'الذي / الذين / ما introducing a relative clause.' },
  { id: 'silah', arabic: 'صلة الموصول', english: 'Relative Clause', category: 'phrase', hint: 'Clause completing an Ism Mawsul (no I’rab seat).' },
  { id: 'ism-isharah', arabic: 'اسم إشارة', english: 'Demonstrative', category: 'phrase', hint: 'هذا / ذلك / تلك pointing to a noun.' },
  { id: 'damir-muttasil', arabic: 'ضمير متصل', english: 'Attached Pronoun', category: 'phrase', hint: 'Pronoun attached to noun, verb, or particle.' },

  // Particles
  { id: 'harf-jarr', arabic: 'حرف جر', english: 'Preposition', category: 'particle', hint: 'Puts the following noun into Jarr.' },
  { id: 'harf-atf', arabic: 'حرف عطف', english: 'Conjunction', category: 'particle', hint: 'Connects words or clauses (و، ف، ثم، أو).' },
  { id: 'harf-nasb', arabic: 'حرف نصب', english: 'Subjunctive Particle', category: 'particle', hint: 'Puts a present verb into Nasb (أن، لن، كي).' },
  { id: 'harf-jazm', arabic: 'حرف جزم', english: 'Jussive Particle', category: 'particle', hint: 'Puts a present verb into Jazm (لم، لما، لا).' },
  { id: 'harf-nafy', arabic: 'حرف نفي', english: 'Negation Particle', category: 'particle', hint: 'Negates a verb or noun phrase (لا، ما).' },
  { id: 'harf-tawkid', arabic: 'حرف توكيد', english: 'Emphasis Particle', category: 'particle', hint: 'Adds certainty or emphasis (إنّ، قد، لَـ).' },
  { id: 'harf-istifham', arabic: 'حرف استفهام', english: 'Question Particle', category: 'particle', hint: 'Interrogative particle (أَ، هل).' },
  { id: 'harf-shart', arabic: 'أداة شرط', english: 'Conditional Tool', category: 'particle', hint: 'Introduces a conditional sentence (إنْ، إذا، مَن).' },
];

export interface RelationPreset {
  id: string;
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  description: string;
}

export const RELATION_PRESETS: RelationPreset[] = [
  {
    id: 'idafah',
    labelArabic: 'مضاف ← مضاف إليه',
    labelEnglish: 'Idafah (Possession)',
    tone: 'emerald',
    description: 'Links the possessed noun (Mudaf) to its genitive possessor (Mudaf Ilayh).',
  },
  {
    id: 'tawsifi',
    labelArabic: 'موصوف ← صفة',
    labelEnglish: 'Noun → Adjective',
    tone: 'teal',
    description: 'Links a described noun (Mawsuf) to its matching adjective (Sifah / Na’t).',
  },
  {
    id: 'jar-majrur',
    labelArabic: 'جار ← مجرور',
    labelEnglish: 'Prep → Genitive',
    tone: 'sky',
    description: 'Connects a preposition (Harf Jarr) to the noun it governs.',
  },
  {
    id: 'mutaalliq',
    labelArabic: 'متعلق بـ',
    labelEnglish: "Muta'alliq (Attached to)",
    tone: 'sky',
    description: 'Links a prepositional or adverbial phrase to the verb or predicate it modifies.',
  },
  {
    id: 'fil-fail',
    labelArabic: 'فعل ← فاعل',
    labelEnglish: 'Verb → Doer',
    tone: 'amber',
    description: 'Connects an active verb to its grammatical doer (Fa’il).',
  },
  {
    id: 'fil-maful',
    labelArabic: 'فعل ← مفعول به',
    labelEnglish: 'Verb → Direct Object',
    tone: 'amber',
    description: 'Connects a transitive verb to its direct object (Maf’ul bihi).',
  },
  {
    id: 'mubtada-khabar',
    labelArabic: 'مبتدأ ← خبر',
    labelEnglish: 'Subject → Predicate',
    tone: 'emerald',
    description: 'Links the subject of a nominal sentence to its completing predicate.',
  },
  {
    id: 'nasb-fil',
    labelArabic: 'ناصب ← فعل منصوب',
    labelEnglish: 'Subjunctive → Verb',
    tone: 'violet',
    description: 'Links a particle like أن or لن to the present verb it makes Mansub.',
  },
  {
    id: 'mawsul-silah',
    labelArabic: 'موصول ← صلة',
    labelEnglish: 'Relative → Clause',
    tone: 'violet',
    description: 'Connects a relative pronoun (الذين) to its explanatory Silah clause.',
  },
  {
    id: 'atf',
    labelArabic: 'معطوف عليه ← معطوف',
    labelEnglish: 'Conjoined Pair',
    tone: 'rose',
    description: 'Connects two parallel words or clauses joined by و / ف / ثم.',
  },
  {
    id: 'badal',
    labelArabic: 'مبدل منه ← بدل',
    labelEnglish: 'Appositive (Badal)',
    tone: 'teal',
    description: 'Links an antecedent noun to its clarifying substitute (Badal).',
  },
];

export interface PhraseGroupPreset {
  id: string;
  labelArabic: string;
  labelEnglish: string;
  tone: RelationTone;
  defaultLevel: number;
  description: string;
}

export const PHRASE_GROUP_PRESETS: PhraseGroupPreset[] = [
  {
    id: 'murakkab-idafi',
    labelArabic: 'مركب إضافي',
    labelEnglish: 'Idafah Phrase',
    tone: 'emerald',
    defaultLevel: 0,
    description: 'Mudaf + Mudaf Ilayh functioning as a single noun unit.',
  },
  {
    id: 'murakkab-tawsifi',
    labelArabic: 'مركب توصيفي',
    labelEnglish: 'Adjective Phrase',
    tone: 'teal',
    defaultLevel: 0,
    description: 'Mawsuf + Sifah describing a noun.',
  },
  {
    id: 'jar-majrur-phrase',
    labelArabic: 'جار ومجرور',
    labelEnglish: 'Prepositional Phrase',
    tone: 'sky',
    defaultLevel: 0,
    description: 'Preposition and its genitive noun (Muta’alliq).',
  },
  {
    id: 'masdar-muawwal-group',
    labelArabic: 'مصدر مؤول',
    labelEnglish: 'Interpreted Verbal Noun',
    tone: 'violet',
    defaultLevel: 1,
    description: 'أَنْ + verb acting together as a noun/object.',
  },
  {
    id: 'silah-clause',
    labelArabic: 'صلة الموصول',
    labelEnglish: 'Relative Clause',
    tone: 'violet',
    defaultLevel: 1,
    description: 'Clause explaining a relative pronoun (الَّذِينَ / مَا).',
  },
  {
    id: 'jumlah-ismiyyah',
    labelArabic: 'جملة اسمية',
    labelEnglish: 'Nominal Sentence',
    tone: 'emerald',
    defaultLevel: 2,
    description: 'Complete nominal clause (Mubtada’ + Khabar).',
  },
  {
    id: 'jumlah-filiyyah',
    labelArabic: 'جملة فعلية',
    labelEnglish: 'Verbal Sentence',
    tone: 'amber',
    defaultLevel: 2,
    description: 'Complete verbal clause (Fi’l + Fa’il + Objects).',
  },
  {
    id: 'jumlah-haliyyah',
    labelArabic: 'جملة حالية',
    labelEnglish: 'Circumstantial Clause (Hal)',
    tone: 'rose',
    defaultLevel: 1,
    description: 'Clause describing the state during the main action.',
  },
  {
    id: 'khabar-clause',
    labelArabic: 'خبر جملة',
    labelEnglish: 'Predicate Clause',
    tone: 'teal',
    defaultLevel: 1,
    description: 'Entire phrase or clause serving as the Khabar.',
  },
  {
    id: 'maful-clause',
    labelArabic: 'جملة مفعول به',
    labelEnglish: 'Object Clause',
    tone: 'amber',
    defaultLevel: 1,
    description: 'Phrase or clause acting as a direct object.',
  },
];

export const NAHW_GUIDE_SECTIONS = [
  {
    id: 'method',
    titleArabic: 'منهجية التركيب',
    titleEnglish: 'Four-Step Tarkeeb Workflow',
    intro:
      'Follow this disciplined order on every verse—matching classical Nahw walkthroughs so complex Ayahs break down cleanly.',
    items: [
      {
        arabic: '١. تصنيف الكلمة',
        english: '1. Classify Every Token (Ism / Fi’l / Harf)',
        detail:
          'Split attached clitics first (و، ف، ب، ل، pronouns) so each independent word carries one clear part of speech.',
      },
      {
        arabic: '٢. المركبات الجزئية',
        english: '2. Group Local Phrases (Murakkabaat)',
        detail:
          'Link tight adjacent pairs first: Jar-Majrur, Idafah (Mudaf + Mudaf Ilayh), Mawsuf + Sifah, and Isharah + Mushar Ilayh.',
      },
      {
        arabic: '٣. تحديد نوع الجملة',
        english: '3. Identify Clause Type (Ismiyyah vs. Fi’liyyah)',
        detail:
          'If a clause begins with a noun, look for Mubtada’ and Khabar. If it begins with a verb, look for Fa’il, Maf’ul bihi, and Muta’alliq.',
      },
      {
        arabic: '٤. الربط بين الجمل',
        english: '4. Connect Clauses & Modifiers',
        detail:
          'Draw higher-level arrows showing Silah (relative clauses), Ma’tuf (conjoined clauses), Hal, or Masdar Mu’awwal acting as an object.',
      },
    ],
  },
  {
    id: 'nominal',
    titleArabic: 'الجملة الاسمية',
    titleEnglish: 'Nominal Sentences (Jumlah Ismiyyah)',
    intro:
      'A sentence opening with a noun (or Inna/Kana) expressing permanence, identity, or an enduring attribute.',
    items: [
      {
        arabic: 'المبتدأ والخبر',
        english: "Mubtada' + Khabar",
        detail:
          'Both default to Raf’ (مرفوع). The Mubtada’ is typically definite (معرفة) while the Khabar is typically indefinite (نكرة).',
      },
      {
        arabic: 'إنّ وأخواتها',
        english: 'Inna & Its Sisters (إنّ، أنّ، كأنّ، لكنّ، ليت، لعلّ)',
        detail:
          'Enter a nominal sentence to put the Mubtada’ into Nasb (اسم إنّ) while keeping the Khabar in Raf’ (خبر إنّ).',
      },
      {
        arabic: 'كان وأخواتها',
        english: 'Kana & Its Sisters (كان، أصبح، ليس، ما زال)',
        detail:
          'Keep the Mubtada’ in Raf’ (اسم كان) and shift the Khabar into Nasb (خبر كان).',
      },
    ],
  },
  {
    id: 'verbal',
    titleArabic: 'الجملة الفعلية',
    titleEnglish: 'Verbal Sentences (Jumlah Fi’liyyah)',
    intro:
      'A sentence anchored by an active or passive verb highlighting action, renewal, or unfolding events.',
    items: [
      {
        arabic: 'الفعل والفاعل',
        english: "Fi'l + Fa'il (Active Verb & Doer)",
        detail:
          'Every active verb MUST have a Fa’il (Raf’)—either an explicit noun following it, an attached pronoun, or an implied pronoun (ضمير مستتر).',
      },
      {
        arabic: 'المبني للمجهول ونائب الفاعل',
        english: "Passive Verb + Na'ib Fa'il",
        detail:
          'Example: اسْتُضْعِفُوا (they were oppressed). The grammatical recipient steps into Raf’ as deputy doer.',
      },
      {
        arabic: 'المفعول به والمتعلقات',
        english: "Objects (Maf'ul Bihi) & Attached Phrases",
        detail:
          'Direct objects take Nasb. Some verbs like جَعَلَ (to make) take TWO direct objects (e.g., هُمْ + أَئِمَّةً in 28:5).',
      },
    ],
  },
  {
    id: 'phrases',
    titleArabic: 'المركبات الناقصة',
    titleEnglish: 'Key Incomplete Phrases (Murakkabaat)',
    intro:
      'Phrases combine multiple words into a single grammatical slot inside a larger sentence.',
    items: [
      {
        arabic: 'المركب الإضافي',
        english: 'Idafah (Mudaf + Mudaf Ilayh)',
        detail:
          'Example: رَبِّ الْعَالَمِينَ. The Mudaf drops ال and Tanwin; the Mudaf Ilayh is always Jarr.',
      },
      {
        arabic: 'المركب التوصيفي',
        english: 'Tawsifi (Mawsuf + Sifah)',
        detail:
          'Example: الْكِتَابِ الْمُبِينِ. Matches across 4 properties: Case, Definiteness, Gender, and Number.',
      },
      {
        arabic: 'المركب الجاري',
        english: 'Jar & Majrur (Prepositional Phrase)',
        detail:
          'Example: فِي الْأَرْضِ. Acts as Muta’alliq linked to a verb or an implied predicate.',
      },
      {
        arabic: 'الموصول والصلة',
        english: 'Relative Pronoun + Silah Clause',
        detail:
          'Example: الَّذِينَ اسْتُضْعِفُوا. The verb clause completes الَّذِينَ and contains a returning pronoun (عائد).',
      },
    ],
  },
];
