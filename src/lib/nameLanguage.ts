/**
 * Which language is an entry's NAME written in?
 *
 * The page declares `<html lang="en">` and nothing else, so a screen reader
 * pronounces every non-Latin entry name with English phonetics. There are 89
 * such names on the landscape. "マナビDX" read as English is not a mangled
 * word, it is noise, and the reader cannot tell it was ever a name.
 *
 * This never guesses. Each rule below is a fact about the string or about the
 * provider's own domain, and a name that satisfies no rule is returned as
 * `undefined` — left unmarked exactly as it is today, rather than labelled
 * wrongly. Announcing Ukrainian in a Russian voice, or Urdu in an Arabic one,
 * would be worse than the silence it replaces, and script alone cannot tell
 * those apart.
 *
 * scripts/test-name-language.mjs pins the rules against the real catalogue.
 */

/** Kana appear only in Japanese. */
const KANA = /[぀-ゟ゠-ヿ]/;
const CYRILLIC = /[\u0400-\u04ff]/;
const HANGUL = /[가-힯]/;
const THAI = /[฀-๿]/;
const HAN = /[一-鿿]/;
const OTHER_NON_LATIN = /[֐-׿؀-ۿЀ-ӿऀ-ॿ]/;

/**
 * Country-code top-level domains whose language is unambiguous for a name
 * already known to be non-Latin. Deliberately excludes multi-language states
 * where the ccTLD would not settle it.
 */
const TLD_LANGUAGE: Record<string, string> = {
  jp: 'ja',
  kr: 'ko',
  th: 'th',
  cn: 'zh-Hans',
  tw: 'zh-Hant',
  hk: 'zh-Hant',
  ua: 'uk',
  ru: 'ru',
  ir: 'fa',
  // No Latin-script language belongs in this map. The caller only consults it
  // for a run that is NOT Latin, so a `vi` row could never label Vietnamese —
  // it could only put "Vietnamese" on the Han or kana run of a name that
  // happens to sit on a .vn domain, which is what it did.
};

/**
 * Characters that exist in only one of the two Chinese writing systems. A name
 * carrying more of one set than the other is written in that system; this is a
 * property of the text, not an inference about the provider.
 */
// Also excluded: characters that Japanese shinjitai simplified the same way
// mainland China did — 学, 数, 点. They are ordinary modern Japanese, so
// counting them as evidence of Chinese labelled 統計学 and 人工知能学会 as
// Simplified Chinese. No entry hit that today; five Japanese entries sit on
// non-.jp hosts and were saved only by a kana character or a hand-written
// override, which is not a rule, it is luck.
// Any character that exists unchanged in both systems is excluded: it would
// score for both sides and cancel the signal, which is how the first version
// of this rule silently returned undefined for plainly Traditional names.
const SIMPLIFIED_ONLY = new Set(
  '语术习课机网络时间据视觉产业务开发应实现两个华为电极础临处过后关键别设备详细则义归纳质变强调优势节编导论动',
);
// Only characters where Traditional Chinese and modern Japanese actually
// DIFFER. The first version listed 56, of which 43 — 語術習課機網絡時間視業務
// 開現個華為電極礎臨過後鍵別設備詳細則義納質強調優勢節編導論動 — are ordinary
// Japanese too, so they were evidence of nothing while being counted as
// evidence of Chinese. Measured on a generic host, that labelled 機械翻訳,
// 自然言語処理論 and 画像認識技術 as Traditional Chinese. Each character below
// is one Japanese simplified differently (學/学, 數/数, 發/発, 實/実, 處/処,
// 關/関, 應/応 …), so its presence really does rule Japanese out.
const TRADITIONAL_ONLY = new Set(
  '學數據覺產發實兩處關歸變點應',
);

// Names whose language is certain from the provider but which no rule above
// reaches — mostly mainland Chinese and Taiwanese providers and authors on a
// generic top-level domain, a kanji-only Japanese title, and one Urdu name in
// Arabic script — carry it on their own row: `nameLanguage` in
// data/landscape-source (validate-landscape.mjs, NAME LANGUAGE), passed in as
// `recorded` below. Until 2026-11-01 they were an EXPLICIT map here, keyed by
// row id, so renaming or removing one of those rows meant editing this file.

/** Does this name's script belong to the language a country domain implies? */
function scriptSuitsLanguage(name: string, language: string): boolean {
  if (language.startsWith('zh') || language === 'ja') {
    return HAN.test(name) || KANA.test(name);
  }
  if (language === 'ko') {
    return HANGUL.test(name);
  }
  if (language === 'th') {
    return THAI.test(name);
  }
  if (language === 'ru' || language === 'uk') {
    if (!CYRILLIC.test(name)) return false;
    // Asking only "is this Cyrillic" makes the ccTLD the sole judge, so a
    // Ukrainian name on a .ru host was announced as Russian and vice versa.
    // These letters exist in one alphabet and not the other, so when the name
    // carries them they outrank the domain.
    const ukrainianOnly = /[іїєґІЇЄҐ]/.test(name);
    const russianOnly = /[ыэъёЫЭЪЁ]/.test(name);
    if (ukrainianOnly && russianOnly) return false;
    if (ukrainianOnly) return language === 'uk';
    if (russianOnly) return language === 'ru';
    return true;
  }
  if (language === 'fa' || language === 'ur') {
    return /[؀-ۿ]/.test(name);
  }
  // Fail closed. A language this function has no test for is a language whose
  // script we cannot confirm, and returning true there let the ccTLD alone
  // decide — the exact guess this module exists to refuse.
  return false;
}

function hostOf(homepage: string | undefined): string {
  if (!homepage) {
    return '';
  }
  const match = /^https?:\/\/([^/?#]+)/i.exec(homepage);
  return match ? match[1]!.toLowerCase() : '';
}

/**
 * Returns a BCP-47 tag for the name's own language, or undefined when no rule
 * settles it. Callers should omit the attribute entirely on undefined.
 *
 * `recorded` is the row's own `nameLanguage`, where an editor recorded one:
 * it settles a non-Latin name that the script and the domain cannot, and it
 * never labels a Latin name.
 */
export function nameLanguage(
  name: string,
  homepage?: string,
  recorded?: string,
): string | undefined {
  if (!name) {
    return undefined;
  }
  const hasNonLatin =
    KANA.test(name) ||
    HANGUL.test(name) ||
    THAI.test(name) ||
    HAN.test(name) ||
    OTHER_NON_LATIN.test(name);
  if (!hasNonLatin) {
    return undefined;
  }

  if (KANA.test(name)) {
    return 'ja';
  }
  if (HANGUL.test(name)) {
    return 'ko';
  }
  if (THAI.test(name)) {
    return 'th';
  }

  const host = hostOf(homepage);
  const tld = host.includes('.') ? host.slice(host.lastIndexOf('.') + 1) : '';
  const fromTld = TLD_LANGUAGE[tld];
  // A country domain is evidence only when the name's script belongs to that
  // country's language. Without this, Cyrillic on a .ua host became Ukrainian
  // whatever it said, Hebrew on a .ru host became Russian, and a Uyghur name
  // on a .cn host became Chinese — the precise mislabels this module refuses
  // to make from script alone, arrived at through the domain instead. Nothing
  // in the catalogue triggers it today; the first Central Asian entry would.
  if (fromTld && scriptSuitsLanguage(name, fromTld)) {
    return fromTld;
  }

  if (recorded) {
    return recorded;
  }

  if (HAN.test(name)) {
    let simplified = 0;
    let traditional = 0;
    for (const ch of name) {
      if (SIMPLIFIED_ONLY.has(ch)) {
        simplified += 1;
      } else if (TRADITIONAL_ONLY.has(ch)) {
        traditional += 1;
      }
    }
    // A name carrying characters from BOTH sets is not written in either
    // Chinese system — neither mixes them. Japanese does: its post-war
    // shinjitai forms simplified some characters the way mainland China did
    // and left others as they were, so "機械学習基礎" holds one
    // simplified-only character and three traditional-only ones. The first
    // version of this rule counted them and returned zh-Hant, which announced
    // a Japanese course title in Taiwanese Mandarin. Anything mixed now falls
    // through to undefined unless the row records its name language, because
    // "Japanese" is a guess here and "unmarked" is the truth.
    // Japanese shinjitai forms — 学, 数, 点 — are shared with Simplified
    // Chinese and are NOT counted above, because on their own they are just
    // modern Japanese. But a name that pairs one of them with a
    // traditional-only character is written in neither Chinese system:
    // Traditional Chinese writes 學習, never 学習. That is "機械学習基礎".
    const shinjitai = /[学数点]/.test(name);
    if ((simplified > 0 && traditional > 0) || (shinjitai && traditional > 0)) {
      return undefined;
    }
    if (simplified > traditional) {
      return 'zh-Hans';
    }
    if (traditional > simplified) {
      return 'zh-Hant';
    }
  }

  return undefined;
}

/** One run of an entry name, with the language it should be announced in. */
export type NameSegment = {text: string; lang?: string};

const NON_LATIN_RUN =
  /[぀-ヿ가-힯฀-๿ऀ-ॿ؀-ۿ֐-׿Ѐ-ӿ一-鿿]+[\s·、。，]*/gu;

/**
 * Split a name into runs, marking only the non-Latin ones.
 *
 * Marking the WHOLE string was the first attempt and it made things worse for
 * the names it was supposed to help. "ModelScope 教程 (ModelScope Classroom)"
 * is 6% non-Latin; "李宏毅 (Hung-yi Lee) — NTU Machine Learning and GenAI
 * courses" is 7%. Tagging those `zh` told a screen reader to announce eleven
 * English words in Mandarin — the exact failure this module exists to avoid,
 * arrived at from the other direction.
 *
 * A run shorter than the whole string is only worth marking if it is really
 * there, so single stray characters inside otherwise-Latin text are left
 * alone by the caller's language rule returning undefined.
 */
export function nameSegments(
  name: string,
  homepage?: string,
  /** The row's recorded `nameLanguage`, where one is recorded. */
  recorded?: string,
  /**
   * The entry's own verified content language, where one is recorded. It is
   * better evidence than anything inferable from the name — a human read the
   * provider's page for it — so it settles what the rules cannot. It is only
   * ever applied to a run that is actually in a non-Latin script, because a
   * Brazilian entry recorded as pt-BR must not put a language on a Latin name.
   */
  contentLanguage?: string,
): NameSegment[] {
  const lang = nameLanguage(name, homepage, recorded) ?? contentLanguage;
  if (!lang) {
    return [{text: name}];
  }
  const segments: NameSegment[] = [];
  let cursor = 0;
  for (const match of name.matchAll(NON_LATIN_RUN)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      segments.push({text: name.slice(cursor, start)});
    }
    segments.push({text: match[0], lang});
    cursor = start + match[0].length;
  }
  if (cursor < name.length) {
    segments.push({text: name.slice(cursor)});
  }
  return segments.length > 0 ? segments : [{text: name}];
}
