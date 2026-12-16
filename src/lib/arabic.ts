// Offline Arabic text assistant: automatic tashkeel, beautiful letter spacing, and smart font choice.
import type { TextSettings } from './types';

// Arabic font display names (kept local so this module stays pure / unit-testable)
export const AR_NAMES: Record<string, string> = {
  lalezar: 'Lalezar', changa: 'Changa', 'aref-ruqaa': 'Aref Ruqaa', amiri: 'Amiri', cairo: 'Cairo', alexandria: 'Alexandria',
  'reem-kufi': 'Reem Kufi', marhey: 'Marhey', lemonade: 'Lemonade', 'baloo-arabic': 'Baloo Bhaijaan 2', rakkas: 'Rakkas',
  'noto-naskh': 'Noto Naskh Arabic', scheherazade: 'Scheherazade New', 'el-messiri': 'El Messiri', tajawal: 'Tajawal',
};
export const isArFont = (id?: string) => !!id && id in AR_NAMES;

export interface Suggest { fontId: string; fontName: string; why: string; letterSpacing: number; wordSpacing: number; lineHeight: number; weight: number; tashkeel: string; tashkeelNote: string }

const AR_RE = /[\u0600-\u06FF]/;
export const isArabic = (s: string) => AR_RE.test(s);

// ---------------- tashkeel (diacritics) ----------------
const SUKUN = '\u0652', SHADDA = '\u0651';
const strip = (s: string) => s.replace(/[\u064B-\u065F\u0670]/g, '');

// Curated dictionary of very common words → fully vocalised form (highest quality).
const DICT: Record<string, string> = {
  'الله': 'اللَّه',
  'محمد': 'مُحَمَّد',
  'الرحمن': 'الرَّحْمَٰن',
  'الرحيم': 'الرَّحِيم',
  'السلام': 'السَّلَام',
  'عليكم': 'عَلَيْكُمْ',
  'ورحمة': 'وَرَحْمَةُ',
  'بركاته': 'بَرَكَاتُهُ',
  'مرحبا': 'مَرْحَبًا',
  'أهلا': 'أَهْلًا',
  'وسهلا': 'وَسَهْلًا',
  'شكرا': 'شُكْرًا',
  'عفوا': 'عَفْوًا',
  'نعم': 'نَعَمْ',
  'لا': 'لَا',
  'من': 'مِنْ',
  'في': 'فِي',
  'على': 'عَلَى',
  'إلى': 'إِلَى',
  'عن': 'عَنْ',
  'هذا': 'هَذَا',
  'هذه': 'هَذِهِ',
  'ذلك': 'ذَلِكَ',
  'الذي': 'الَّذِي',
  'التي': 'الَّتِي',
  'الذين': 'الَّذِينَ',
  'ما': 'مَا',
  'ماذا': 'مَاذَا',
  'هو': 'هُوَ',
  'هي': 'هِيَ',
  'أنا': 'أَنَا',
  'نحن': 'نَحْنُ',
  'هم': 'هُمْ',
  'أنت': 'أَنْتَ',
  'أنتِ': 'أَنْتِ',
  'كل': 'كُلّ',
  'بعض': 'بَعْض',
  'جدا': 'جِدًّا',
  'أكثر': 'أَكْثَر',
  'أقل': 'أَقَلّ',
  'أفضل': 'أَفْضَل',
  'أحسن': 'أَحْسَن',
  'جديد': 'جَدِيد',
  'جديدة': 'جَدِيدَة',
  'خاص': 'خَاصّ',
  'خاصة': 'خَاصَّة',
  'مجانا': 'مَجَّانًا',
  'الآن': 'الْآن',
  'اليوم': 'الْيَوْم',
  'غدا': 'غَدًا',
  'أمس': 'أَمْس',
  'صباح': 'صَبَاح',
  'مساء': 'مَسَاء',
  'الخير': 'الْخَيْر',
  'النور': 'النُّور',
  'حب': 'حُبّ',
  'قلب': 'قَلْب',
  'روح': 'رُوح',
  'حياة': 'حَيَاة',
  'أمل': 'أَمَل',
  'سلام': 'سَلَام',
  'خير': 'خَيْر',
  'شر': 'شَرّ',
  'نور': 'نُور',
  'ظلام': 'ظَلَام',
  'ماء': 'مَاء',
  'هواء': 'هَوَاء',
  'نار': 'نَار',
  'أرض': 'أَرْض',
  'سماء': 'سَمَاء',
  'شمس': 'شَمْس',
  'قمر': 'قَمَر',
  'نجم': 'نَجْم',
  'نجوم': 'نُجُوم',
  'بحر': 'بَحْر',
  'جبل': 'جَبَل',
  'مدينة': 'مَدِينَة',
  'بيت': 'بَيْت',
  'دار': 'دَار',
  'طريق': 'طَرِيق',
  'عالم': 'عَالَم',
  'زمن': 'زَمَن',
  'وقت': 'وَقْت',
  'ساعة': 'سَاعَة',
  'يوم': 'يَوْم',
  'أسبوع': 'أُسْبُوع',
  'شهر': 'شَهْر',
  'سنة': 'سَنَة',
  'عام': 'عَام',
  'قرن': 'قَرْن',
  'كبير': 'كَبِير',
  'صغير': 'صَغِير',
  'جميل': 'جَمِيل',
  'قوي': 'قَوِيّ',
  'ضعيف': 'ضَعِيف',
  'سريع': 'سَرِيع',
  'بطيء': 'بَطِيء',
  'سهل': 'سَهْل',
  'صعب': 'صَعْب',
  'طويل': 'طَوِيل',
  'قصير': 'قَصِير',
  'عريض': 'عَرِيض',
  'رفيع': 'رَفِيع',
  'ثقيل': 'ثَقِيل',
  'خفيف': 'خَفِيف',
  'حار': 'حَارّ',
  'بارد': 'بَارِد',
  'ساخن': 'سَاخِن',
  'دافئ': 'دَافِئ',
  'ناعم': 'نَاعِم',
  'خشن': 'خَشِن',
  'حلو': 'حُلْو',
  'مر': 'مُرّ',
  'عربي': 'عَرَبِيّ',
  'عربية': 'عَرَبِيَّة',
  'مصري': 'مِصْرِيّ',
  'مصر': 'مِصْر',
  'العربية': 'الْعَرَبِيَّة',
  'لغة': 'لُغَة',
  'كلمة': 'كَلِمَة',
  'حرف': 'حَرْف',
  'كتاب': 'كِتَاب',
  'قلم': 'قَلَم',
  'ورقة': 'وَرَقَة',
  'مدرسة': 'مَدْرَسَة',
  'جامعة': 'جَامِعَة',
  'طالب': 'طَالِب',
  'معلم': 'مُعَلِّم',
  'علم': 'عِلْم',
  'معرفة': 'مَعْرِفَة',
  'عمل': 'عَمَل',
  'شغل': 'شُغْل',
  'مهنة': 'مِهْنَة',
  'شركة': 'شَرِكَة',
  'متجر': 'مَتْجَر',
  'سوق': 'سُوق',
  'سعر': 'سِعْر',
  'أسعار': 'أَسْعَار',
  'جودة': 'جَوْدَة',
  'ضمان': 'ضَمَان',
  'خدمة': 'خِدْمَة',
  'توصيل': 'تَوْصِيل',
  'مجاني': 'مَجَّانِيّ',
  'عرض': 'عَرْض',
  'خصم': 'خَصْم',
  'تخفيض': 'تَخْفِيض',
  'تخفيضات': 'تَخْفِيضَات',
  'عروض': 'عُرُوض',
  'جديدنا': 'جَدِيدُنَا',
  'حصري': 'حَصْرِيّ',
  'حصريا': 'حَصْرِيًّا',
  'مميز': 'مُمَيَّز',
  'فاخر': 'فَاخِر',
  'راقي': 'رَاقِي',
  'أنيق': 'أَنِيق',
  'عصري': 'عَصْرِيّ',
  'حديث': 'حَدِيث',
  'قديم': 'قَدِيم',
  'أصلي': 'أَصْلِيّ',
  'مضمون': 'مَضْمُون',
  'ممتاز': 'مُمْتَاز',
  'رائع': 'رَائِع',
  'مذهل': 'مُذْهِل',
  'خيال': 'خَيَال',
  'حلم': 'حُلْم',
  'نجاح': 'نَجَاح',
  'فوز': 'فَوْز',
  'فريق': 'فَرِيق',
  'بطل': 'بَطَل',
  'قوة': 'قُوَّة',
  'طاقة': 'طَاقَة',
  'سرعة': 'سُرْعَة',
  'أداء': 'أَدَاء',
  'تصميم': 'تَصْمِيم',
  'إبداع': 'إِبْدَاع',
  'فن': 'فَنّ',
  'فنان': 'فَنَّان',
  'صورة': 'صُورَة',
  'لون': 'لَوْن',
  'ألوان': 'أَلْوَان',
  'شكل': 'شَكْل',
  'خط': 'خَطّ',
  'رسم': 'رَسْم',
  'طباعة': 'طِبَاعَة',
  'إعلان': 'إِعْلَان',
  'إعلانات': 'إِعْلَانَات',
  'حملة': 'حَمْلَة',
  'تسويق': 'تَسْوِيق',
  'مبيعات': 'مَبِيعَات',
  'زبون': 'زَبُون',
  'عميل': 'عَمِيل',
  'عملاء': 'عُمَلَاء',
  'هاتف': 'هَاتِف',
  'موبايل': 'مُوبَايْل',
  'حاسوب': 'حَاسُوب',
  'برنامج': 'بَرْنَامَج',
  'تطبيق': 'تَطْبِيق',
  'موقع': 'مَوْقِع',
  'إنترنت': 'إِنْتَرْنِت',
  'مستقبل': 'مُسْتَقْبَل',
  'حاضر': 'حَاضِر',
  'ماضي': 'مَاضِي',
  'تاريخ': 'تَارِيخ',
  'قصة': 'قِصَّة',
  'حكاية': 'حِكَايَة',
  'أسطورة': 'أُسْطُورَة',
  'ملك': 'مَلِك',
  'ملكي': 'مَلَكِيّ',
  'ملكة': 'مَلِكَة',
  'أمير': 'أَمِير',
  'سيد': 'سَيِّد',
  'سيدة': 'سَيِّدَة',
  'صديق': 'صَدِيق',
  'صديقي': 'صَدِيقِي',
  'أخ': 'أَخ',
  'أخت': 'أُخْت',
  'أب': 'أَب',
  'أم': 'أُمّ',
  'ابن': 'ابْن',
  'بنت': 'بِنْت',
  'ولد': 'وَلَد',
  'طفل': 'طِفْل',
  'أطفال': 'أَطْفَال',
  'رجل': 'رَجُل',
  'امرأة': 'امْرَأَة',
  'ناس': 'نَاس',
  'شعب': 'شَعْب',
  'وطن': 'وَطَن',
  'بلاد': 'بِلَاد',
  'دولة': 'دَوْلَة',
  'حكومة': 'حُكُومَة',
  'سنة سعيدة': 'سَنَة سَعِيدَة',
  'كل عام وأنتم بخير': 'كُلّ عَامٍ وَأَنْتُمْ بِخَيْر',
  'رمضان كريم': 'رَمَضَان كَرِيم',
  'عيد سعيد': 'عِيد سَعِيد',
  'عيد مبارك': 'عِيد مُبَارَك',
  'كل سنة وأنت طيب': 'كُلّ سَنَةٍ وَأَنْتَ طَيِّب',
  'مبروك': 'مَبْرُوك',
  'ألف مبروك': 'أَلْف مَبْرُوك',
  'تهانينا': 'تَهَانِينَا',
  'بالتوفيق': 'بِالتَّوْفِيق',
  'تفوق': 'تَفَوُّق',
  'تميز': 'تَمَيُّز',
  'إنجاز': 'إِنْجَاز',
  'هدف': 'هَدَف',
  'حلمي': 'حُلْمِي',
  'طموح': 'طُمُوح',
};

const DIACRITIC = /[\u064E\u064F\u0650\u0652\u0651]/;

// Words that take a tanween fatha in the accusative — very common in headlines
const TANWEEN_FATH: Record<string, string> = {
  'مرحبا': 'مَرْحَبًا', 'أهلا': 'أَهْلًا', 'وسهلا': 'وَسَهْلًا', 'شكرا': 'شُكْرًا', 'عفوا': 'عَفْوًا', 'جدا': 'جِدًّا', 'مجانا': 'مَجَّانًا',
  'حصريا': 'حَصْرِيًّا', 'أبدا': 'أَبَدًا', 'أيضا': 'أَيْضًا', 'غدا': 'غَدًا', 'يوميا': 'يَوْمِيًّا', 'شخصيا': 'شَخْصِيًّا', 'رسميا': 'رَسْمِيًّا',
  'مثلا': 'مَثَلًا', 'أولا': 'أَوَّلًا', 'أخيرا': 'أَخِيرًا', 'فعلا': 'فِعْلًا', 'حقا': 'حَقًّا', 'كثيرا': 'كَثِيرًا', 'قليلا': 'قَلِيلًا',
};
// Words where the final ن should get a sukun rather than a fatha
const END_SUKUN = /^(الْ?[\u0621-\u064A]+|من|عن|أن|إن|لن|كن|هم|كم|تم|نا|ه)$/;
// prefixes (conjunctions / prepositions) that attach to the following word without changing its shape
const PREFIXES = new Set(['و', 'ف', 'ب', 'ل', 'ك']);

/** Light automatic tashkeel: exact dictionary words first, then conservative grammar hints. */
export function autoTashkeel(src: string, level: 'light' | 'full' = 'light'): { text: string; note: string } {
  if (!isArabic(src)) return { text: src, note: 'No Arabic text to vocalise.' };
  if (DIACRITIC.test(src)) return { text: src, note: 'Text already has tashkeel — left as is.' };
  let hits = 0, partial = 0;
  const out = src.split(/(\s+)/).map((w) => {
    if (!w.trim()) return w;
    const lead = w.match(/^[^\u0621-\u06FF]*/)?.[0] ?? '';
    const trail = w.match(/[^\u0621-\u06FF]*$/)?.[0] ?? '';
    let core = w.slice(lead.length, w.length - trail.length);
    if (!core) return w;
    // 1) exact dictionary hit
    if (DICT[core]) { hits++; return lead + DICT[core] + trail; }
    // 2) conjunction / preposition prefix + dictionary word (و + كلمة)
    if (core.length > 3 && PREFIXES.has(core[0]) && DICT[core.slice(1)]) {
      hits++; return lead + core[0] + (core[0] === 'و' ? 'َ' : core[0] === 'ف' ? 'َ' : 'ِ') + DICT[core.slice(1)] + trail;
    }
    // 2b) "ال" + dictionary word (ال + نجاح → النَّجَاح)
    if (core.startsWith('ال') && DICT[core.slice(2)]) {
      hits++; const rest = DICT[core.slice(2)];
      // sun letters get a shadda on the first letter instead of a sukun on the lam
      const sun = 'تثدذرزسشصضطظلن';
      if (sun.includes(rest[0] ?? '')) {
        // sun letter: shadda (and its vowel) go on the letter AFTER the alef
        const r0 = rest[0], r1 = rest[1] ?? '';
        if (r1 === SHADDA) return lead + 'ال' + r0 + SHADDA + rest.slice(2) + trail;
        const vow = r1 === 'َ' || r1 === 'ُ' || r1 === 'ِ' ? r1 : '';
        return lead + 'ال' + r0 + SHADDA + vow + rest.slice(1 + (vow ? 1 : 0)) + trail;
      }
      return lead + 'ا' + 'لْ' + rest + trail;
    }
    // 3) tanween fatha list
    if (TANWEEN_FATH[core]) { hits++; return lead + TANWEEN_FATH[core] + trail; }
    // 4) very safe hint: a final "ن" after a long vowel or with 4+ letters gets a sukun (كَانْ / الْعَالَمْ style is avoided: only with level full)
    if (level === 'full' && core.length >= 3 && core.endsWith('ن') && END_SUKUN.test(core)) {
      partial++; return lead + core.slice(0, -1) + SUKUN + trail;
    }
    return lead + core + trail;
  }).join('');
  return {
    text: out,
    note: hits
      ? `Dictionary: ${hits} word${hits > 1 ? 's' : ''} fully vocalised${partial ? ` + ${partial} light sukun` : ''}. Remaining words are left unvocalised on purpose — automatic tashkeel is a draft; please review.`
      : 'No dictionary words found — try the light level or add diacritics manually. Automatic tashkeel is a draft; please review.',
  };
}
export function removeTashkeel(src: string): string { return strip(src); }

// ---------------- smart font + spacing ----------------
const WORDS: [RegExp, string[]][] = [
  [/^(عرض|خصم|تخفيض|تخفيضات|عروض|sale|offer|discount|mega)$/i, ['lalezar', 'changa', 'anton']],
  [/^(رمضان|عيد|مبروك|تهانينا|سلام|سلاماً|مرحبا|أهلا)$/i, ['aref-ruqaa', 'amiri', 'lalezar']],
  [/^(شعر|قصيدة|حكمة|رواية|قصة)$/i, ['amiri', 'noto-naskh', 'scheherazade']],
  [/^(تقنية|تكنولوجيا|برمجة|كود|تطبيق|رقمي|ذكاء|tech|code|digital)$/i, ['cairo', 'alexandria', 'reem-kufi']],
  [/^(قهوة|مقهى|مطعم|طعام|حلويات|حلوى|بيتزا|برجر|coffee|cafe|food)$/i, ['marhey', 'lemonade', 'lalezar']],
  [/^(أطفال|اطفال|طفل|لعب|مرح|سعيد|fun|kids|happy)$/i, ['marhey', 'baloo-arabic', 'rakkas']],
];
const PICK: Record<string, { id: string; why: string }> = {
  lalezar: { id: 'lalezar', why: 'Lalezar — thick display headlines, maximum impact from a distance' },
  changa: { id: 'changa', why: 'Changa — modern condensed advertising style, very legible' },
  'aref-ruqaa': { id: 'aref-ruqaa', why: 'Aref Ruqaa — classical calligraphic elegance for greetings & occasions' },
  amiri: { id: 'amiri', why: 'Amiri — Naskh calligraphy, calm and literary' },
  cairo: { id: 'cairo', why: 'Cairo — clean geometric Kufi for tech & corporate' },
  alexandria: { id: 'alexandria', why: 'Alexandria — contemporary friendly Kufi' },
  'reem-kufi': { id: 'reem-kufi', why: 'Reem Kufi — geometric Kufi with a luxurious feel' },
  marhey: { id: 'marhey', why: 'Marhey — playful rounded letters for fun & food brands' },
  lemonade: { id: 'lemonade', why: 'Lemonade — soft hand-lettered café vibe' },
  'baloo-arabic': { id: 'baloo-arabic', why: 'Baloo Arabic — chunky rounded, great for kids' },
  rakkas: { id: 'rakkas', why: 'Rakkas — bold decorative display' },
  'noto-naskh': { id: 'noto-naskh', why: 'Noto Naskh — highly readable book text' },
  scheherazade: { id: 'scheherazade', why: 'Scheherazade — traditional Naskh for longer passages' },
  'el-messiri': { id: 'el-messiri', why: 'El Messiri — balanced modern Arabic with character' },
  tajawal: { id: 'tajawal', why: 'Tajawal — neutral, versatile UI-style Arabic' },
  cairo2: { id: 'cairo', why: 'Cairo — clean geometric Kufi' },
  'aref-2': { id: 'aref-ruqaa', why: 'Aref Ruqaa — calligraphic' },
};

export function suggestArabic(text: string, cur?: Pick<TextSettings, 'fontId' | 'weight'>): Suggest {
  const t = text.trim();
  const ar = isArabic(t);
  const bare = strip(t).replace(/[^\u0600-\u06FF\s]/g, '').trim();
  const words = bare.split(/\s+/).filter(Boolean);
  const chars = bare.replace(/\s+/g, '').length;
  const longest = words.reduce((a, w) => (w.length > a.length ? w : a), '');
  let id = 'lalezar'; const whyBits: string[] = [];

  // 1) intent / keyword rules
  const key = words.slice(0, 2).join(' ');
  for (const [re, ids] of WORDS) {
    if (re.test(words[0] ?? '') || re.test(key) || re.test(longest)) { id = ids[0]; whyBits.push(`keyword match on "${re.test(words[0] ?? '') ? words[0] : re.test(key) ? key : longest}"`); break; }
  }
  // 2) structural heuristics
  if (!whyBits.length) {
    if (chars > 28) { id = 'cairo'; whyBits.push(`long text (${chars} letters) → a calm, highly legible Kufi keeps lines readable`); }
    else if (members(words, ['رمضان', 'عيد', 'مبروك', 'سلام', 'تهانينا', 'أهلا', 'مرحبا'])) { id = 'aref-ruqaa'; whyBits.push('occasion / greeting wording → calligraphic Ruqaa feels festive'); }
    else if (longest.length <= 5 && words.length <= 2) { id = 'lalezar'; whyBits.push(`short punchy word${words.length > 1 ? 's' : ''} (${longest.length} letters) → thick display font fills the scene`); }
    else if (longest.length <= 8) { id = 'changa'; whyBits.push(`medium-length word "${longest}" → condensed display keeps it bold but tight`); }
    else { id = 'reem-kufi'; whyBits.push(`long word "${longest}" → geometric Kufi keeps the long word elegant and legible`); }
  }
  // 3) mixed-script line: never break the Arabic
  if (/[A-Za-z]/.test(t)) whyBits.push('mixed Arabic + Latin line → bidirectional engine keeps word order correct');
  const pick = PICK[id] ?? PICK.lalezar;
  const short = chars <= 8;
  const letterSpacing = !ar ? 0.04 : 0;          // Arabic letters must stay connected — never add letter spacing
  const wordSpacing = short ? 0.08 : 0.02;
  const lineHeight = chars > 40 ? 1.45 : 1.25;
  const weight = 700;
  const tash = autoTashkeel(t);
  const reasons = [...whyBits, ar ? 'letter spacing 0 (keeps Arabic letters joined), word spacing ' + wordSpacing : 'Latin: slight tracking 0.04'];
  if (cur?.fontId && cur.fontId !== id && isArFont(cur.fontId)) reasons.push(`current font "${AR_NAMES[cur.fontId]}" is valid — this is a suggestion only`);
  return {
    fontId: pick.id, fontName: AR_NAMES[pick.id] ?? pick.id, why: pick.why + ' · ' + reasons.join(' · '),
    letterSpacing, wordSpacing, lineHeight, weight, tashkeel: tash.text, tashkeelNote: tash.note,
  };
}
const members = (words: string[], list: string[]) => words.some((w) => list.includes(w));
