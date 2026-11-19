/**
 * Where a topic's ordered route already lives — one line per topic, shown by
 * /landscape and /learning when a reader filters to that topic.
 *
 * Moved here from src/pages/landscape.tsx on 2026-09-18, unchanged, because
 * a second page needed it. /landscape sends learners to
 * /learning?topic=<key> ("Things to learn from on this"), and that page had
 * no way to reach the route this map already names: a reader who asked for
 * MCP was handed a filtered list of courses and never the page that orders
 * them. A copy on the second page would drift the first time one of them was
 * re-pointed (ai-safety-security was re-pointed the same day), so there is one
 * map and both pages import it.
 */

// A filtered list is a shelf, not a route. For several topics this site has
// already written the ordered answer — "start here, then this, then that" —
// and /landscape linked to none of them: the rendered page carries ~250
// internal links and not one reached a path or collection page.
//
// This is not a ranking of the tiles below. It is a pointer to a page that
// already exists, shown only where one genuinely covers the topic. Topics
// with no such page are absent from this map on purpose, and the strip then
// does not render at all.
export const TOPIC_ROUTES: Record<string, {to: string; label: string}> = {
  'machine-learning': {
    to: '/docs/learn/courses/ai-and-ml',
    label: 'AI and machine learning courses — choose your level and where to start',
  },
  'llm-foundations': {
    to: '/docs/handbook/understand/how-ai-coding-models-actually-work',
    label: 'How AI coding models actually work — the practical foundation',
  },
  'software-engineering-practice': {
    to: '/docs/skills',
    label: 'Build the durable skills behind AI-assisted development',
  },
  'ai-agents': {
    to: '/docs/learn/learn-to-build-agents',
    label: 'Learn to build coding agents — a step-by-step guide',
  },
  'ai-assisted-coding': {
    to: '/docs/learn/where-to-learn',
    label: 'Choose where to learn AI-assisted coding',
  },
  // The topic is "Deployment & operations" and most of what it holds is
  // runtimes, gateways and sandboxes — the hosting shelf is a minority of it.
  // The page this points at is real and ordered, but it answers publishing a
  // project, so the label says that rather than promising the topic. Same
  // honesty as the model-customization entry below. It says what the page
  // does, not what it doesn't ("— hosting only, not model serving" until
  // 2026-10-17); /explore's guide says "on one part of it" from areaGuides.json.
  'devops-deployment': {
    to: '/docs/tools/hosting-deployment',
    label: 'Publish a project to a public URL',
  },
  'ai-evaluation': {
    to: '/docs/handbook/grow/making-sense-of-benchmarks',
    label: 'Make sense of benchmarks before choosing from the list',
  },
  'rag-and-data': {
    to: '/docs/learn/retrieval-and-grounded-generation',
    label: 'Retrieval and grounded generation — a step-by-step guide',
  },
  'web-development': {
    to: '/docs/tools/app-builders',
    label: 'Choose an app builder by what must survive the prototype',
  },
  'prompt-engineering': {
    to: '/docs/skills/prompting-and-context',
    label: 'Prompting and context — skills that last, with practice drills',
  },
  'data-and-sql': {
    to: '/docs/tutorials/data-and-apis',
    label: 'Data and APIs — a hands-on, step-by-step guide',
  },
  'mcp-and-tools': {
    to: '/docs/tools/mcp-servers',
    label: 'MCP servers: write one tool first, then choose by the job',
  },
  'programming-foundations': {
    to: '/docs/start-here/paths/the-full-path',
    label: 'Never written code? Follow the free guided path',
  },
  // This collection is routes-by-access-need — it belongs to the half of the
  // old 'accessibility' topic about working WITH a disability, not the half
  // about auditing someone else's web page.
  'coding-with-a-disability': {
    to: '/docs/learn/collections/accessible-ai-coding',
    label: 'Accessible AI coding — guides by access need',
  },
  'building-accessible-software': {
    to: '/docs/skills/accessibility',
    label: 'Build accessible software — five checks and practice drills',
  },
  // Until 2026-09-18 this pointed at the private-and-local collection, which
  // answers "keep my code on my machine" — one corner of the topic. The route
  // that answers the topic itself is the ordered security path: mechanism,
  // an attack you run yourself, permissions, sandboxing, evidence.
  'ai-safety-security': {
    to: '/docs/learn/use-coding-agents-safely',
    label: 'Use coding agents safely — a step-by-step guide to the security material',
  },
  'career-and-community': {
    to: '/docs/learn/collections/proof-of-learning',
    label: 'Proof of learning — which certificates are genuinely free',
  },
  // Added 2026-09-18, and worded as what it is. This site has written no
  // fine-tuning route, and a topic with no route used to get no strip — but
  // a reader filtering to this topic is shown training frameworks and
  // courses with nothing that says what post-training is, or that the model
  // their coding tool runs has already had it. The handbook section is that
  // explanation: supervised fine-tuning, then reinforcement learning, then
  // rewards from passing tests. The label says "background" so it cannot be
  // read as the ordered route the other entries are.
  // The section now also answers the reader's own question ("Do you need to
  // do this yourself?") and routes on from it — to the shelf, the license
  // chapter and evals. That paragraph and this entry belong together: if it
  // moves, this anchor and label move with it. The label still says
  // "background" because the section explains and decides; it does not order
  // a route.
  'model-customization': {
    to: '/docs/handbook/understand/how-ai-coding-models-actually-work#how-it-learned-to-follow-instructions',
    label: 'How models learn to follow instructions (background)',
  },
};

/**
 * The areas whose TOPIC_ROUTES page is `path` (a site path without the
 * baseUrl or a hash, e.g. '/docs/skills'; a trailing slash is ignored, since
 * an index.md doc's permalink carries one, '/docs/skills/', while its route
 * and its built page do not), in this map's order. A route with
 * an anchor counts for the page it is on, so the handbook's "how AI coding
 * models actually work" page is How LLMs work's page and holds Model
 * customization's section.
 *
 * Read by src/theme/DocItem/Content (2026-09-29): each area's guide at
 * /explore/<topic> names this page as "The Hub's page for this area", and the
 * page links back to the guide in one line derived from this map, so there is
 * no per-page copy to drift when a topic is re-pointed. An empty list is every
 * other doc page, which renders no line.
 */
export function topicsRoutedTo(path: string): string[] {
  const page = path.length > 1 ? path.replace(/\/$/, '') : path;
  return Object.keys(TOPIC_ROUTES).filter((topic) => TOPIC_ROUTES[topic]!.to.split('#')[0] === page);
}

// The same pointers for a TYPED query, so a reader who searches rather than
// picks a topic still meets the page that orders the answer. Measured
// 2026-09-23: /landscape?q=mcp returned 177 rows across eight tool shelves and
// no route at all, while the topic dropdown's "MCP & tools" showed one. Whole
// trimmed query only, lower-cased, so "mcp" matches and "mcp server for
// postgres" does not. No 'security' key: a reader typing it may want scanners
// (/docs/tools/quality) as much as agent safety, and a wrong pointer is worse
// than none.
export const QUERY_ROUTES: Record<string, {to: string; label: string}> = {
  mcp: TOPIC_ROUTES['mcp-and-tools']!,
  'model context protocol': TOPIC_ROUTES['mcp-and-tools']!,
  'prompt injection': TOPIC_ROUTES['ai-safety-security']!,
  sandbox: TOPIC_ROUTES['ai-safety-security']!,
  rag: TOPIC_ROUTES['rag-and-data']!,
  eval: TOPIC_ROUTES['ai-evaluation']!,
  evals: TOPIC_ROUTES['ai-evaluation']!,
  evaluation: TOPIC_ROUTES['ai-evaluation']!,
  evaluations: TOPIC_ROUTES['ai-evaluation']!,
  benchmark: TOPIC_ROUTES['ai-evaluation']!,
  benchmarks: TOPIC_ROUTES['ai-evaluation']!,
  'fine-tuning': TOPIC_ROUTES['model-customization']!,
  'fine tuning': TOPIC_ROUTES['model-customization']!,
  'code review': {
    to: '/docs/tools/quality',
    label: 'Review, test & secure code — how to choose',
  },
};

export function routeForQuery(query: string): {to: string; label: string} | null {
  return QUERY_ROUTES[query.trim().toLowerCase()] ?? null;
}
