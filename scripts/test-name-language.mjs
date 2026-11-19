// CHECK — the name-language rules the landscape actually calls.
//
// The point of this module is that it NEVER guesses: a name it cannot settle
// must come back undefined, so the attribute is omitted rather than wrong.
// These assertions execute src/lib/nameLanguage.ts against the real catalogue,
// and the negative cases are the ones that matter — a rule that starts
// labelling Ukrainian as Russian must fail here, not ship.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {nameLanguage, nameSegments} from '../src/lib/nameLanguage.ts';

const landscape = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'data', 'landscape.json'), 'utf8'),
);

function* walk(node) {
  if (Array.isArray(node)) {
    for (const value of node) yield* walk(value);
  } else if (node && typeof node === 'object') {
    if (typeof node.id === 'string' && typeof node.name === 'string') {
      yield node;
    }
    for (const value of Object.values(node)) yield* walk(value);
  }
}

const entries = [...walk(landscape)];
assert.ok(entries.length > 1000, 'expected the real catalogue');

// --- Latin names are never labelled. -----------------------------------
assert.equal(nameLanguage('GitHub Copilot', 'https://github.com'), undefined);
assert.equal(nameLanguage('Colab', 'https://colab.research.google.com'), undefined);
assert.equal(nameLanguage(''), undefined);

// --- Script alone settles three languages. -----------------------------
assert.equal(nameLanguage('マナビDX (Manabi DX)', 'https://manabi-dx.ipa.go.jp/'), 'ja');
assert.equal(nameLanguage('부스트코스 (boostcourse)', 'https://www.boostcourse.org/'), 'ko');
assert.equal(nameLanguage('Kasetsart การวิเคราะห์', 'https://learningx.ku.ac.th/'), 'th');

// Kana wins over the domain: a .com Japanese name is still Japanese.
assert.equal(nameLanguage('ディープラーニング入門', 'https://example.com/'), 'ja');

// --- Han script needs a second signal. ---------------------------------
assert.equal(nameLanguage('人工智能通识', 'https://www.icourse163.org/'), undefined,
  'Han text on a generic domain with no distinguishing characters must stay unmarked');
assert.equal(nameLanguage('国家高等教育智慧教育平台', 'https://higher.smartedu.cn/ai'), 'zh-Hans');
assert.equal(nameLanguage('生成式 AI 應用系統與工程', 'https://www.ewant.org/'), 'zh-Hant',
  'traditional-only characters settle it without a ccTLD');

// Japanese kanji-only names must never be labelled Chinese. Japanese shinjitai
// mixes characters that the two Chinese systems keep apart, so a name holding
// both kinds is written in neither — the earlier rule counted them and marked
// a Keio course title as Traditional Chinese.
assert.equal(
  nameLanguage('Keio 機械学習基礎', 'https://speakerdeck.com/keiocourse'),
  undefined,
  'a name mixing simplified-only and traditional-only characters is not Chinese',
);
// CHANGED 2026-11-01 (data out of code): the third argument was a row id
// looked up in an EXPLICIT map in src/lib/nameLanguage.ts; it is now the
// row's own recorded `nameLanguage`. Same name, same answer. That the real
// rows record it, and that it takes effect, is checked on the catalogue below.
assert.equal(
  nameLanguage('Keio 機械学習基礎', 'https://speakerdeck.com/x', 'ja'),
  'ja',
  'a recorded name language settles what the character rule refuses to guess',
);

// Kanji-only Japanese on a non-.jp host must not become Chinese. 学, 数 and 点
// are Japanese shinjitai as well as Simplified Chinese, so counting them as
// evidence labelled 統計学 and 人工知能学会 as Simplified Chinese. Nothing in
// the catalogue hit this; five Japanese entries sit on non-.jp hosts and were
// saved only by a kana character or a hand-written override.
for (const japanese of ['統計学', '人工知能学会', '情報処理学会']) {
  assert.equal(
    nameLanguage(japanese, 'https://example.com/'),
    undefined,
    `${japanese} must not be labelled Chinese from shinjitai characters`,
  );
}

// The Japanese trap, in full. The first fix removed three shared characters
// from the Simplified set; 43 of the 56 in the TRADITIONAL set were also
// ordinary Japanese, so a kanji-only Japanese name still scored as Traditional
// Chinese. These are the names that proved it.
for (const japanese of [
  '機械翻訳',
  '自然言語処理論',
  '画像認識技術',
  '生成AI開発実務',
]) {
  assert.equal(
    nameLanguage(japanese, 'https://example.com/'),
    undefined,
    `${japanese} is Japanese and must not be labelled Chinese`,
  );
}

// Traditional Chinese must still resolve where a character really does rule
// Japanese out — 應 is 応 in Japanese, 學 is 学, 實 is 実.
assert.equal(
  nameLanguage('生成式 AI 應用系統與工程', 'https://github.com/x'),
  'zh-Hant',
  'a genuinely traditional-only character must still settle it',
);

// A country domain is evidence only when the script belongs to that country's
// language. Otherwise the domain reintroduces exactly the mislabels the script
// rules refuse to make.
assert.equal(
  // Every letter here belongs to both alphabets, so the domain is the only
  // evidence there is and it decides.
  nameLanguage('Курс машинного навчання', 'https://example.ua/'),
  'uk',
  'ambiguous Cyrillic on a Ukrainian domain is Ukrainian',
);
assert.equal(
  // This one is Russian ("Artificial intelligence" — note the ы, which
  // Ukrainian does not have) sitting on a .ua host. The first version of this
  // test asserted it was Ukrainian, which is how the mislabel got a passing
  // grade. When the script and the domain disagree, neither wins.
  nameLanguage('Искусственный интеллект', 'https://example.ua/'),
  undefined,
  'Russian text on a Ukrainian domain must not be relabelled by the domain',
);
assert.equal(
  nameLanguage('בינה מלאכותית', 'https://example.ru/'),
  undefined,
  'Hebrew on a Russian domain must not become Russian',
);
assert.equal(
  nameLanguage('ئەقلىي ئىقتىدار', 'https://example.cn/'),
  undefined,
  'Arabic-script Uyghur on a Chinese domain must not become Chinese',
);

// Only the non-Latin run carries the attribute. Marking a whole mostly-English
// name told a screen reader to announce eleven English words in Mandarin.
const mixed = nameSegments(
  '李宏毅 (Hung-yi Lee) — NTU Machine Learning',
  'https://www.csie.ntu.edu.tw/~miulab/',
);
assert.ok(mixed.length > 1, 'a mixed name must split into runs');
assert.equal(mixed[0].lang, 'zh-Hant');
assert.ok(
  mixed.slice(1).every((segment) => !segment.lang),
  'the English remainder must carry no language',
);
assert.equal(
  mixed.map((segment) => segment.text).join(''),
  '李宏毅 (Hung-yi Lee) — NTU Machine Learning',
  'segmentation must not lose or reorder a character',
);

// --- The rules that exist to prevent a WRONG label. --------------------
// Cyrillic is not automatically Russian, and Arabic script is not
// automatically Arabic. Both must fall through unless the domain says so.
assert.equal(nameLanguage('Всесвітній університет', 'https://prometheus.org.ua/'), 'uk');
assert.equal(nameLanguage('Всесвітній університет', 'https://example.org/'), undefined);
assert.equal(nameLanguage('اردو اے آئی', 'https://urduai.org/'), undefined,
  'Arabic script on a generic domain must not be labelled Arabic');
// CHANGED 2026-11-01 (data out of code): a recorded code, not the row id.
assert.equal(nameLanguage('اردو اے آئی', 'https://urduai.org/', 'ur'), 'ur',
  'a recorded name language is how a known provider is settled');

// A recorded name language never labels a Latin name, and never outranks a
// rule that settles the name itself: kana, Hangul, Thai, or a country domain
// whose script suits the name (the order the explicit map had).
assert.equal(nameLanguage('GitHub Copilot', 'https://github.com', 'ja'), undefined,
  'a recorded name language marks only a non-Latin name');
assert.equal(nameLanguage('ディープラーニング入門', 'https://example.com/', 'zh-Hans'), 'ja',
  'kana settle it before anything recorded');
assert.equal(nameLanguage('国家高等教育智慧教育平台', 'https://higher.smartedu.cn/ai', 'zh-Hant'), 'zh-Hans',
  'a country domain whose script suits the name settles it before anything recorded');
assert.equal(nameLanguage('人工智能通识', 'https://www.icourse163.org/', 'zh-Hans'), 'zh-Hans',
  'what the rules leave unmarked, the record settles');
assert.deepEqual(
  nameSegments('Keio 機械学習基礎', 'https://speakerdeck.com/x', 'ja'),
  [{text: 'Keio '}, {text: '機械学習基礎', lang: 'ja'}],
  'only the non-Latin run carries the recorded language',
);

// --- Every recorded name language takes effect. ------------------------
// CHANGED 2026-11-01 (data out of code): replaces "every explicit override
// must still name a real entry". The overrides were an EXPLICIT map of row
// ids in src/lib/nameLanguage.ts; each is now a `nameLanguage` field on its
// row, so it cannot outlive the row and renaming or removing the row needs
// no code edit. What can still fail silently is a recorded language that
// never applies — on a name with no non-Latin run, or on one a rule settles
// differently first — or a code outside the closed list. Each fails here.
const languageCodes = new Set(
  Object.keys(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'languageLabels.json'), 'utf8'))),
);
const recordedRows = entries.filter((entry) => entry.nameLanguage !== undefined);
assert.ok(recordedRows.length > 0, 'no row records a nameLanguage — the check below would prove nothing');
for (const entry of recordedRows) {
  const homepage = entry.officialUrl ?? entry.homepage;
  assert.ok(languageCodes.has(entry.nameLanguage), `${entry.id}: nameLanguage '${entry.nameLanguage}' is not in src/data/languageLabels.json`);
  const announced = nameLanguage(entry.name, homepage, entry.nameLanguage);
  assert.equal(
    announced,
    entry.nameLanguage,
    `${entry.id} records nameLanguage '${entry.nameLanguage}', but its name is announced as ${announced === undefined ? 'nothing (no non-Latin run)' : `'${announced}' by a rule that settles it first`} — the recorded value never applies`,
  );
  assert.ok(
    nameSegments(entry.name, homepage, entry.nameLanguage).some((segment) => segment.lang === entry.nameLanguage),
    `${entry.id}: no run of its name carries the recorded language`,
  );
}
// And the module keeps no table of rows: no string in it is a row id.
{
  const {stringLiterals} = await import('./lib/string-literals.mjs');
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'lib', 'nameLanguage.ts'), 'utf8');
  const rowIds = new Set(entries.map((entry) => entry.id));
  const named = stringLiterals(source).map((literal) => literal.value).filter((value) => rowIds.has(value));
  assert.deepEqual(named, [], `src/lib/nameLanguage.ts names row id(s) ${named.join(', ')} — record the row's nameLanguage in its shelf file instead`);
}

// --- The domain must never outrank the script. -------------------------
//
// A ccTLD is weak evidence: it says where a server is, not what alphabet a
// name is written in. Each of these was a real wrong answer on 2026-08-29.
for (const [name, url, expected, why] of [
  [
    'Trường 人工智能 Hanoi',
    'https://uet.vnu.edu.vn/course',
    undefined,
    'Han characters on a Vietnamese domain were announced as Vietnamese',
  ],
  [
    'Курс: язык программирования',
    'https://example.ua/x',
    undefined,
    "Russian-only letters (ы) on a .ua host must not be called Ukrainian",
  ],
  [
    'Київський курс',
    'https://example.ru/x',
    undefined,
    "Ukrainian-only letters (ї) on a .ru host must not be called Russian",
  ],
  // ...while plain Cyrillic, which both alphabets share, still resolves.
  ['Хендбуки Яндекса', 'https://education.yandex.ru/x', 'ru', 'plain Cyrillic on .ru'],
  ['Всесвітній університет', 'https://prometheus.org.ua/x', 'uk', 'Ukrainian on .ua'],
]) {
  assert.equal(nameLanguage(name, url), expected, why);
}

// --- Coverage report, and a floor so the rules cannot quietly stop. -----
const nonLatin = entries.filter((entry) =>
  /[぀-ヿ가-힯฀-๿ऀ-ॿ؀-ۿ֐-׿Ѐ-ӿ一-鿿]/.test(
    entry.name,
  ),
);
const labelled = nonLatin.filter((entry) =>
  nameLanguage(entry.name, entry.officialUrl ?? entry.homepage, entry.nameLanguage),
);
console.log(
  `name language — ${labelled.length} of ${nonLatin.length} non-Latin entry names carry a language; ${
    nonLatin.length - labelled.length
  } left deliberately unmarked`,
);
assert.ok(
  labelled.length >= Math.floor(nonLatin.length * 0.7),
  `only ${labelled.length}/${nonLatin.length} non-Latin names resolve — the rules have stopped matching the catalogue`,
);

console.log('Name-language checks passed.');
