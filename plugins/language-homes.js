// Data for the Language Navigator's language homes: per-language counts by kind
// of help and the people who publish in each language, small enough to load
// with the page.
//
// Discovery round, 2026-10-30. Reads what plugins/materials-index.js and
// plugins/people-evidence.js wrote, in allContentLoaded, so docusaurus.config.ts
// registers it after them.
//
// Writes @generated/language-homes/default/language-homes.json:
//
//   languages  {code: {total, made, editions, machine, school,
//                      kinds: {kind: [made, other]}}}
//              for every language a navigator row is in. `made` is "made in
//              the language" (plugins/lib/language-homes.js isMadeIn: listed
//              first, at most three languages); `editions` is everything else
//              in it — a translation, a dub, one of many languages.
//   school     permalinks of rows whose learning-index `track` is made for
//              school classrooms (young learners and their teachers)
//   machine    permalinks of rows whose record says it is machine-translated
//   people     {languageGroupKey: {total, educators, list}} — the People map's
//              people who publish in the language, ordered by its editorial
//              fields and name (never by reach), the first six projected
//   english    the editors' newcomer picks whose original is English: the
//              "keep going in English" route for a thin language
//
// so the page never imports people-slim.json (1 MB) or learning-index.json
// (1.4 MB) to say what kind of help exists in a language.

const fs = require('fs');
const path = require('path');
const {isAssistiveInputRoute} = require('./lib/navigator-need.js');
const {
  KIND_KEYS,
  kindKeyOf,
  isMadeIn,
  machineTranslated,
  SCHOOL_TRACKS,
  compareNames,
  comparePeople,
  languageGroupKey,
} = require('./lib/language-homes.js');

const PEOPLE_SHOWN = 6;

function reader(generatedFilesDir, plugin, registerAfter) {
  const dir = path.join(generatedFilesDir, plugin, 'default');
  return (file) => {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      throw new Error(
        `language-homes: ${plugin} has not written ${file} yet. ` +
          `Register this plugin after '${registerAfter}'.`,
      );
    }
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  };
}

function projectPerson(person) {
  const out = {
    id: person.id,
    name: person.name,
    role: person.role,
    personType: person.personType,
    primaryPlatform: person.primaryPlatform,
  };
  if (person.avatar) out.avatar = person.avatar;
  if (person.startFor?.length) {
    out.startFor = person.startFor;
    if (person.startWhy) out.startWhy = person.startWhy;
  }
  return out;
}

function projectLanguageHomes({entries, learningItems, navigatorEntries, people}) {
  const unmapped = [...new Set(entries.filter((entry) => kindKeyOf(entry) === null).map((entry) => entry.group))];
  if (unmapped.length > 0) {
    throw new Error(
      `language-homes: no kind of help for shelf group(s) ${unmapped.join(', ')}. ` +
        'Add each to KINDS in plugins/lib/language-homes.js.',
    );
  }

  const trackByPermalink = new Map(
    learningItems.filter((item) => item.track && item.permalink).map((item) => [item.permalink, item.track]),
  );
  const school = entries
    .filter((entry) => SCHOOL_TRACKS.has(trackByPermalink.get(entry.permalink)))
    .map((entry) => entry.permalink)
    .sort(compareNames);
  const machine = entries.filter(machineTranslated).map((entry) => entry.permalink).sort(compareNames);
  const schoolSet = new Set(school);
  const machineSet = new Set(machine);

  const languages = {};
  const codes = [...new Set(entries.flatMap((entry) => entry.languages ?? []))]
    .filter((code) => !/^en(-|$)/i.test(code))
    .sort(compareNames);
  for (const code of codes) {
    const rows = entries.filter((entry) => entry.languages.includes(code));
    const kinds = Object.fromEntries(KIND_KEYS.map((key) => [key, [0, 0]]));
    let made = 0;
    for (const entry of rows) {
      const own = isMadeIn(entry, code);
      if (own) made += 1;
      kinds[kindKeyOf(entry)][own ? 0 : 1] += 1;
    }
    languages[code] = {
      total: rows.length,
      made,
      editions: rows.length - made,
      machine: rows.filter((entry) => machineSet.has(entry.permalink)).length,
      school: rows.filter((entry) => schoolSet.has(entry.permalink)).length,
      kinds,
    };
  }

  const byKey = new Map();
  for (const person of people) {
    for (const key of new Set((person.languages ?? []).map(languageGroupKey))) {
      if (key === 'en') continue;
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(person);
    }
  }
  const peopleByKey = {};
  for (const key of [...byKey.keys()].sort(compareNames)) {
    const list = byKey.get(key).sort(comparePeople);
    peopleByKey[key] = {
      total: list.length,
      educators: list.filter((person) => person.personType === 'educator').length,
      list: list.slice(0, PEOPLE_SHOWN).map(projectPerson),
    };
  }

  // The English route: the editors' newcomer picks made in English, learning
  // material only, none made for one way of working. The page ranks them in
  // its stated order (rankLanguageMatches); here only a stable order.
  const english = navigatorEntries
    .filter(
      (entry) =>
        entry.section === 'learn' &&
        Boolean(entry.landmark && entry.recommendedFor) &&
        entry.level === 'newcomer' &&
        (entry.languages ?? [])[0] === 'en' &&
        !isAssistiveInputRoute(entry),
    )
    .sort((a, b) => compareNames(a.title, b.title))
    .map((entry) => ({
      title: entry.title,
      description: entry.description,
      permalink: entry.permalink,
      section: entry.section,
      group: entry.group,
      level: entry.level,
      cost: entry.cost,
      format: entry.format,
      language: entry.language,
      languages: entry.languages,
      landmark: entry.landmark,
      recommendedFor: entry.recommendedFor,
      landmarkReviewed: entry.landmarkReviewed,
      lastChecked: entry.lastChecked,
      languageChecked: entry.languageChecked,
    }));

  return {languages, school, machine, people: peopleByKey, english};
}

function languageHomesPlugin(context) {
  return {
    name: 'language-homes',
    getPathsToWatch() {
      return [path.join(context.siteDir, 'data', 'people.json')];
    },
    async allContentLoaded({actions}) {
      const materials = reader(context.generatedFilesDir, 'materials-index', './plugins/materials-index.js');
      const peopleData = reader(context.generatedFilesDir, 'people-evidence', './plugins/people-evidence.js');
      const data = projectLanguageHomes({
        entries: materials('language-navigator-entries.json'),
        learningItems: materials('learning-index.json').items ?? [],
        navigatorEntries: materials('navigator-entries.json'),
        people: peopleData('people-slim.json').people ?? [],
      });
      const json = JSON.stringify(data);
      await actions.createData('language-homes.json', json);
      console.log(
        `language-homes: ${Object.keys(data.languages).length} languages, ` +
          `${Object.keys(data.people).length} people groups, ${data.english.length} English picks, ` +
          `${(Buffer.byteLength(json) / 1024).toFixed(1)} KiB`,
      );
    },
  };
}

module.exports = languageHomesPlugin;
module.exports.projectLanguageHomes = projectLanguageHomes;
