// The canonical Landscape related-result vocabulary and weighted tokens.
// Build-time residual search tokens and the browser execute these same rules.
// The site-wide Lunr index is independent.

/** @param {string} value @returns {string} */
function normalizeSearchText(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase();
}

const RELATED_STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'to', 'of', 'my', 'on', 'in', 'with', 'and', 'or',
  'that', 'i', 'me', 'it', 'who', 'you', 'your', 'where', 'can', 'could',
  'want', 'wants', 'need', 'needs', 'someone', 'without', 'before', 'they',
  'through', 'inside', 'because', 'by', 'from', 'at', 'into', 'than', 'about',
  'this', 'one', 'how', 'several',
  'cannot', 'kid',
]);

const RELATED_PHRASES = [
  [/open[ -]source/g, 'opensource'],
  [/open[ -]weights?/g, 'openweight'],
  [/machine[ -]learning/g, 'machinelearning'],
  [/pull[ -]requests?/g, 'pullrequest'],
  [/screen[ -]reader/g, 'screenreader'],
  [/command[ -]line/g, 'terminal'],
  [/api[ -]keys?/g, 'apikey'],
  [/version[ -]control/g, 'versioncontrol'],
  [/self[ -]hosted/g, 'selfhosted'],
  [/on[ -]device/g, 'ondevice'],
  [/public[ -]links?/g, 'publiclink'],
  [/no[ -]cost/g, 'free'],
  [/low[ -]cost/g, 'affordable'],
  [/hands[ -]on/g, 'interactive'],
  [/non[ -]profit/g, 'nonprofit'],
];

const RELATED_GROUPS = [
  ['code', 'coding', 'programming', 'programmer', 'developer', 'development'],
  ['program', 'programs', 'programme', 'programmes', 'cohort', 'cohorts'],
  [
    'agent', 'agents', 'assistant', 'assistants', 'bot', 'bots', 'chatbot',
    'chatbots', 'autonomous', 'autonomously',
  ],
  ['affordable', 'cheap', 'budget'],
  ['model', 'models', 'llm', 'llms'],
  ['terminal', 'cli', 'shell'],
  ['local', 'locally', 'offline', 'ondevice', 'selfhosted'],
  ['editor', 'ide'],
  ['dependency', 'dependencies', 'package', 'packages', 'npm', 'supplychain'],
  ['automatic', 'automatically', 'automated'],
  ['pullrequest', 'pr', 'prs'],
  ['repository', 'repositories', 'repo', 'repos'],
  ['host', 'hosting', 'hosted', 'deploy', 'deployment'],
  ['security', 'secure', 'malicious', 'malware', 'vulnerability', 'vulnerabilities', 'weakness', 'weaknesses', 'harden'],
  ['test', 'tests', 'testing', 'scan', 'scans', 'check', 'checks', 'evaluate', 'evaluation', 'evals'],
  ['secret', 'secrets', 'apikey', 'credential', 'credentials'],
  ['share', 'sharing', 'publiclink', 'demo'],
  ['mobile', 'android', 'phone'],
  ['data', 'dataset', 'datasets', 'analytics'],
  ['versioncontrol', 'git', 'history', 'undo'],
  ['voice', 'speech', 'handsfree'],
  ['accessibility', 'disabled', 'blind', 'screenreader'],
  ['learn', 'learning', 'course', 'courses', 'training', 'curriculum', 'study', 'lesson', 'lessons', 'class', 'classes', 'classroom', 'semester'],
  ['interactive', 'exercise', 'exercises', 'practice'],
  ['beginner', 'beginners', 'intro', 'introduction', 'gentle', 'newcomer'],
  ['teacher', 'teachers', 'educator', 'educators', 'instructor', 'instructors', 'mentor', 'mentored', 'volunteer', 'volunteers'],
  ['student', 'students', 'undergrad', 'undergrads', 'undergraduate'],
  ['free', 'complimentary', 'gratis', 'freetier'],
  ['award', 'awards', 'grant', 'grants', 'stipend', 'funding', 'fund', 'paid', 'payment'],
  ['competition', 'contest', 'challenge', 'hackathon'],
  ['community', 'forum', 'peer', 'membership'],
  ['project', 'projects'],
  ['university', 'academic', 'academia', 'institute', 'college', 'campus'],
  ['research', 'researcher', 'researchers', 'thesis', 'experiment', 'experiments'],
  ['machinelearning', 'ml'],
  ['startup', 'startups'],
  ['credit', 'credits'],
  ['discount', 'discounts'],
  ['job', 'career', 'employment', 'placement', 'internship'],
  ['certificate', 'certification'],
  ['worldwide', 'global', 'international'],
  ['mathematical', 'math', 'mathematics'],
  ['problem', 'problems', 'puzzle', 'puzzles'],
  ['publication', 'newsletter'],
  ['computer', 'laptop', 'device'],
  ['simple', 'simpler', 'friendly', 'easy'],
  ['install', 'installed', 'installation'],
  ['generate', 'generation', 'generated', 'trained', 'training'],
  ['detect', 'catch', 'block', 'blocked', 'prevent', 'scanner', 'leak', 'leaked'],
  ['run', 'running', 'runtime'],
  ['india', 'indian'],
  ['refugee', 'refugees'],
];

const RELATED_ALIAS = new Map();
for (const group of RELATED_GROUPS) {
  for (const word of group) RELATED_ALIAS.set(word, group[0]);
}

/** @param {string} value @returns {string[]} */
function relatedTokens(value) {
  let normalized = normalizeSearchText(value).replace(/[’']/g, '');
  for (const [pattern, replacement] of RELATED_PHRASES) {
    normalized = normalized.replace(pattern, replacement);
  }
  const tokens = normalized
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => RELATED_ALIAS.get(token) ?? token)
    .filter((token) => token.length > 1 && !RELATED_STOP_WORDS.has(token));
  return [...new Set(tokens)];
}

function weightedTokens(item, shelfLabel, topicLabels) {
  const fields = [
    [item.summary ?? '', 4],
    [item.name ?? '', 2],
    [shelfLabel, 1.5],
    [(item.topics ?? []).map((key) => topicLabels[key] ?? key).join(' '), 1.5],
    [(item.skills ?? []).join(' '), 1],
    [[
      item.cost, item.costNote, item.level, item.scope, item.openness,
      item.modelOpenness, item.deployment, item.inferenceLocation,
    ].filter(Boolean).join(' '), 1],
  ];
  const weights = new Map();
  for (const [text, weight] of fields) {
    for (const token of relatedTokens(text)) {
      weights.set(token, Math.max(weights.get(token) ?? 0, weight));
    }
  }
  // These tokens are already normalized; joining them would invent phrases
  // across token boundaries (api + key becomes secret).
  const factTokens = item.factTokens ?? relatedTokens(
    (item.facts ?? []).map((fact) => fact.value ?? '').join(' '),
  );
  for (const token of factTokens) weights.set(token, Math.max(weights.get(token) ?? 0, 0.75));
  return weights;
}


module.exports = {normalizeSearchText, relatedTokens, weightedTokens};
