import assert from 'node:assert/strict';
import fs from 'node:fs';
import {discoverySearchText, indexDiscoveries, searchDiscoveries} from '../src/lib/discoverySearch.ts';

const words = [
  {id: 'claude', label: 'Claude', description: 'A coding assistant.'},
  {id: 'cpp', label: 'C++', description: 'A systems programming language.'},
  {id: 'sharp', label: 'C#', description: 'A programming language for .NET.'},
  {id: 'c', label: 'C', description: 'A procedural programming language.'},
  {id: 'net', label: 'Dotnet', aliases: ['.NET'], description: 'An application platform.'},
  {id: 'js', label: 'Node.js', description: 'A JavaScript runtime.'},
  {id: 'accent', label: 'Café', description: 'An accent-folding control.'},
];
const before = JSON.stringify(words);
const index = indexDiscoveries(words);
const find = (query) => searchDiscoveries(index, query).map((word) => word.id);
assert.deepEqual(find('C++'), ['cpp'], 'C++ must not collapse to a one-letter search');
assert.deepEqual(find('c#'), ['sharp'], 'C# must stay distinct from C++ and ordinary c words');
assert.equal(find('C')[0], 'c', 'the exact single-letter language remains first for its own name');
assert.notDeepEqual(find('C'), find('C++'));
assert.notDeepEqual(find('C#'), find('C++'));
assert.equal(find('.NET')[0], 'net', 'a canonical alias outranks another entry mentioning it');
assert.deepEqual(find('node.js'), ['js']);
assert.deepEqual(find('Clau'), ['claude'], 'ordinary name prefixes remain useful');
assert.deepEqual(find('cafe'), ['accent'], 'accent folding remains useful');
assert.deepEqual(find('systems language'), ['cpp'], 'multiple words still require every word');
assert.deepEqual(find('systems unreachable'), []);
assert.deepEqual(find(''), []);
assert.equal(JSON.stringify(words), before, 'search never mutates canonical nodes');
assert.equal(discoverySearchText('  C++ / C#  '), 'c++ c#');

const brandWords = [
  {id: 'entry:vs-code-accessibility-docs', label: 'VS Code accessibility documentation', description: 'Editor accessibility guidance.'},
  {id: 'entry:vs-code', label: 'Visual Studio Code', description: 'A free code editor.'},
  {id: 'entry:claude-code', label: 'Claude Code', description: 'A coding agent.'},
  {id: 'entry:gemini-cli', label: 'Gemini CLI', description: 'A terminal agent.'},
  {id: 'entry:nodejs', label: 'Node.js', description: 'A JavaScript runtime.'},
  {id: 'separate', label: 'Separate concepts', description: 'blue red'},
];
const brandBefore = JSON.stringify(brandWords);
const brandIndex = indexDiscoveries(brandWords);
const brandFind = (query) => searchDiscoveries(brandIndex, query).map((word) => word.id);
assert.equal(brandFind('VS Code')[0], 'entry:vs-code', 'the canonical entry slug finds the tool before documents that mention it');
assert.equal(brandFind('VSCode')[0], 'entry:vs-code', 'a complete canonical alias also works without its word separator');
assert.equal(brandFind('VisualStudioCode')[0], 'entry:vs-code');
assert.equal(brandFind('ClaudeCode')[0], 'entry:claude-code');
assert.equal(brandFind('GeminiCLI')[0], 'entry:gemini-cli');
assert.equal(brandFind('Nodejs')[0], 'entry:nodejs', 'an authored canonical slug can connect a spelling with different punctuation');
assert.equal(brandFind('Node.js')[0], 'entry:nodejs', 'the original punctuated identity still works');
assert.deepEqual(brandFind('blue red'), ['separate'], 'ordinary independent words retain strict AND matching');
assert.deepEqual(brandFind('bluered'), [], 'description words are never fused into a made-up name');
assert.deepEqual(brandFind('vs unreachable'), []);
assert.deepEqual(brandFind('entry vs code'), [], 'internal node namespaces do not become reader aliases');
assert.equal(JSON.stringify(brandWords), brandBefore, 'derived names never mutate the canonical entries');

const partialNames = indexDiscoveries([
  {id: 'entry:acme-assistant', label: 'Acme Assistant', description: 'A tool.'},
  {id: 'entry:assistant-docs', label: 'Acme Assistant documentation', description: 'A guide.'},
]);
assert.deepEqual(searchDiscoveries(partialNames, 'assistant').map((word) => word.id), ['entry:acme-assistant', 'entry:assistant-docs'], 'internal ID prefixes cannot reorder ordinary partial-name matches');
assert.equal(searchDiscoveries(partialNames, 'assistant docs')[0]?.id, 'entry:assistant-docs', 'a complete canonical ID remains a useful exact identity');

const graph = JSON.parse(fs.readFileSync(new URL('../.docusaurus/explore-pages/default/explore-outline.json', import.meta.url), 'utf8')).discovery;
const actual = searchDiscoveries(indexDiscoveries(Object.values(graph.nodes)), 'C++');
assert.ok(actual.length, 'the real discovery collection contains a C++ destination');
assert.equal(actual[0].id, 'entry:tiny-vllm-course', 'the actual C++/CUDA course is reachable immediately, rather than buried under Claude/Cursor');
assert.ok(actual.every((node) => discoverySearchText([node.label, ...(node.aliases ?? []), node.title ?? '', ...(node.makers ?? []), node.description ?? ''].join(' ')).includes('c++')));

// Ranking (review findings F67, F42, F74, F70, F23, F12). Each check runs on
// its own, so one run lists every broken expectation.
const failures = [];
const check = (name, run) => {
  try { run(); } catch (error) { failures.push(`${name}\n    ${String(error.message).split('\n').join('\n    ')}`); }
};
const finder = (nodes) => {
  const before = JSON.stringify(nodes);
  const found = indexDiscoveries(nodes);
  return (query) => {
    const ids = searchDiscoveries(found, query).map((word) => word.id);
    assert.equal(JSON.stringify(nodes), before, 'search never mutates canonical nodes');
    return ids;
  };
};

// F67, F42: "copilot" led with a maintainer programme and put Microsoft
// Copilot 16th. The cloud's own words lead, then tools, then the long tail.
// A cloud word that only mentions the query in its description stays below
// every name match.
const copilotWords = [
  {id: 'entry:github-copilot-pro-open-source-maintainers', label: 'Copilot Pro free access for open-source maintainers', kind: 'opportunity', description: 'A free plan for maintainers of popular projects.'},
  {id: 'entry:github-copilot-docs', label: 'GitHub Copilot documentation', kind: 'resource', description: 'Official documentation.'},
  {id: 'entry:copilot-cloud-agent', label: 'GitHub Copilot cloud agent', kind: 'tool', description: 'Works on an issue and hands back a pull request.'},
  {id: 'entry:github-copilot', label: 'GitHub Copilot', kind: 'tool', inCloud: true, description: 'An AI coding assistant in your editor.'},
  {id: 'entry:microsoft-365-copilot-education', label: 'Microsoft 365 Copilot in Education', kind: 'opportunity', description: 'For schools with Microsoft 365.'},
  {id: 'entry:microsoft-copilot', label: 'Microsoft Copilot', kind: 'tool', inCloud: true, description: "Microsoft's general-purpose assistant on web and mobile."},
  {id: 'entry:vs-code', label: 'VS Code', kind: 'tool', inCloud: true, description: 'A free code editor with GitHub Copilot built in.'},
];
check('F67/F42 "copilot": cloud words first, then the tool, then the long tail; a description-only cloud word last', () => {
  assert.deepEqual(finder(copilotWords)('copilot'), [
    'entry:github-copilot', 'entry:microsoft-copilot',
    'entry:copilot-cloud-agent',
    'entry:github-copilot-pro-open-source-maintainers', 'entry:github-copilot-docs', 'entry:microsoft-365-copilot-education',
    'entry:vs-code',
  ]);
});

// F74: "rag" matched inside Paraguay and Pragmatic; "meta" inside metasearch.
const shortWords = [
  {id: 'entry:paraguay-idb-ai-training-public-servants', label: 'BID AI Training for Public Servants (Paraguay)', kind: 'opportunity', description: 'A training programme for public servants.'},
  {id: 'entry:the-pragmatic-engineer', label: 'The Pragmatic Engineer', kind: 'resource', description: 'A newsletter on leverage, storage and engineering careers.'},
  {id: 'topic:rag-and-data', label: 'RAG & retrieval', kind: 'topic', description: 'Ground answers in your own documents.'},
  {id: 'entry:lightrag', label: 'LightRAG', kind: 'tool', description: 'A graph-based retrieval framework.'},
  {id: 'entry:searxng', label: 'SearXNG', kind: 'tool', description: 'A privacy-respecting metasearch engine.'},
  {id: 'entry:llama-model', label: 'Llama models', kind: 'tool', description: 'Meta open-weight model family.'},
  {id: 'entry:chatgpt', label: 'ChatGPT', kind: 'tool', description: 'A chat assistant.'},
  {id: 'entry:nodejs', label: 'Node.js', kind: 'tool', description: 'A JavaScript runtime.'},
  {id: 'entry:ntu-genai', label: 'Introduction to Generative AI (生成式人工智慧導論)', kind: 'resource', description: 'A course in Mandarin.'},
];
check('F74 short words match at word starts, not inside other words', () => {
  const find = finder(shortWords);
  assert.deepEqual(find('rag'), ['topic:rag-and-data', 'entry:lightrag'], 'not Paraguay, Pragmatic, leverage or storage; LightRAG still starts a word');
  assert.deepEqual(find('meta'), ['entry:llama-model', 'entry:searxng'], 'the whole word Meta ranks above a word that only starts with it (metasearch)');
  assert.ok(find('para').includes('entry:paraguay-idb-ai-training-public-servants'), 'a word still matches from its own start');
  assert.ok(find('gpt').includes('entry:chatgpt'), 'a CamelCase name keeps its inner word start (ChatGPT)');
  assert.ok(find('js').includes('entry:nodejs'), 'punctuation inside a name starts a word (Node.js)');
  assert.ok(find('生成式').includes('entry:ntu-genai'), 'scripts written without spaces still match inside a run of text');
});

// F70, F23: "anthropic" never found Claude; "aws" put the organization 17th
// and "amazon" 6th. Makers and the item's own title are searchable, weaker
// than the label; organizations lead the long tail that carries their name.
const makerWords = [
  {id: 'entry:anthropic-academy', label: 'Anthropic Academy', kind: 'resource', makers: ['Anthropic'], description: 'Free self-paced courses.'},
  {id: 'entry:claude-for-education', label: 'Claude for Education', kind: 'opportunity', makers: ['Anthropic'], description: 'Campus-wide access for universities.'},
  {id: 'entry:claude', label: 'Claude', kind: 'tool', inCloud: true, makers: ['Anthropic'], description: 'A chat assistant for code generation and file analysis.'},
  {id: 'entry:claude-code', label: 'Claude Code', kind: 'tool', inCloud: true, makers: ['Anthropic'], description: 'A coding agent in your terminal.'},
  {id: 'organization:anthropic-and-claude', label: 'Anthropic', aliases: ['Anthropic and Claude'], kind: 'organization', inCloud: true, description: 'The company behind Claude.'},
  {id: 'entry:aws-activate-credits', label: 'AWS Activate Credits', kind: 'opportunity', makers: ['Amazon and AWS'], description: 'Cloud credits for startups.'},
  {id: 'entry:aws-transform', label: 'AWS Transform', kind: 'tool', makers: ['Amazon and AWS'], description: 'Modernises legacy code.'},
  {id: 'entry:amazon-bedrock', label: 'Amazon Bedrock', kind: 'tool', makers: ['Amazon and AWS'], description: 'Hosted foundation models.'},
  {id: 'organization:aws', label: 'Amazon and AWS', kind: 'organization', description: 'Amazon Web Services and its developer tools.'},
  {id: 'entry:ollama-docs', label: 'Ollama docs', kind: 'resource', description: 'Official documentation.'},
  {id: 'doc:/docs/guides/local-models', label: 'Local models', title: 'Local models with Ollama', kind: 'guide', description: 'Run a model on your laptop.'},
  {id: 'doc:/docs/tutorials/setup/ollama-first-local-model', label: 'Run AI on your laptop', title: 'Run your first local coding model with Ollama', kind: 'tutorial', inCloud: true, description: 'Install a runtime and download a small model.'},
];
check('F70 makers and titles are searchable, weaker than the label', () => {
  const find = finder(makerWords);
  const anthropic = find('anthropic');
  assert.deepEqual(anthropic.slice(0, 3), ['organization:anthropic-and-claude', 'entry:claude', 'entry:claude-code'], 'the organization itself, then the cloud words it makes');
  assert.ok(anthropic.includes('entry:claude-for-education') && anthropic.indexOf('entry:anthropic-academy') < anthropic.indexOf('entry:claude-for-education'), 'outside the cloud, a name match outranks a maker-only match');
  assert.deepEqual(find('anthropic claude'), ['organization:anthropic-and-claude', 'entry:claude', 'entry:claude-code', 'entry:claude-for-education'], 'every word must match, across name and maker');
  assert.deepEqual(find('ollama'), ['doc:/docs/tutorials/setup/ollama-first-local-model', 'entry:ollama-docs', 'doc:/docs/guides/local-models'], 'a renamed cloud word is found by its own title; outside the cloud the label outranks a title');
  assert.equal(find('Run your first local coding model with Ollama')[0], 'doc:/docs/tutorials/setup/ollama-first-local-model', 'a complete title is an exact identity');
});
check('the kind preference sorts the long tail, not the cloud\'s own words', () => {
  assert.deepEqual(finder(makerWords)('claude'), ['entry:claude', 'entry:claude-code', 'organization:anthropic-and-claude', 'entry:claude-for-education'], 'Claude Code starts with the query, so it leads the organization that only carries it');
});
check('F23 an organization comes up first for its everyday name', () => {
  const find = finder(makerWords);
  assert.equal(find('aws')[0], 'organization:aws', 'before AWS Activate Credits and AWS Transform');
  assert.equal(find('amazon')[0], 'organization:aws', 'before Amazon Bedrock');
});

// F12: "llama" put llama.cpp and LlamaIndex before Llama models. The whole
// word leads; a cloud word that only mentions Llama in its description
// (Ollama) never outranks a name match.
const llamaWords = [
  {id: 'entry:llama-cpp', label: 'llama.cpp', kind: 'tool', description: 'A C/C++ engine for running GGUF models locally.'},
  {id: 'entry:llamaindex', label: 'LlamaIndex Framework', kind: 'tool', description: 'A framework for retrieval-augmented agents.'},
  {id: 'entry:ollama', label: 'Ollama', kind: 'tool', inCloud: true, description: 'Runs Llama and other open-weight models on your own computer.'},
  {id: 'entry:llama-model', label: 'Llama models', kind: 'tool', makers: ['Meta'], description: 'Meta open-weight model family with downloadable Llama checkpoints.'},
  {id: 'entry:llama-cookbook', label: 'Llama Cookbook', kind: 'resource', makers: ['Meta'], description: "Meta's recipes for inference and fine-tuning."},
  {id: 'organization:meta', label: 'Meta', kind: 'organization', inCloud: true, description: 'The company behind Facebook, Instagram and WhatsApp.'},
];
check('F12 "llama" leads with Llama models; descriptions never outrank names', () => {
  assert.deepEqual(finder(llamaWords)('llama'), ['entry:llama-model', 'entry:llama-cpp', 'entry:llamaindex', 'entry:llama-cookbook', 'entry:ollama']);
});

// Placeholder descriptions ship as ''; older or partial data may omit them.
check('a missing or empty description is treated as no text', () => {
  const find = finder([
    {id: 'organization:meta', label: 'Meta', kind: 'organization', inCloud: true},
    {id: 'organization:aws', label: 'Amazon and AWS', kind: 'organization', description: ''},
    {id: 'entry:aws-free-tier', label: 'AWS Free Tier', kind: 'opportunity', description: 'Twelve months of limited free usage.'},
  ]);
  assert.deepEqual(find('meta'), ['organization:meta']);
  assert.deepEqual(find('aws'), ['organization:aws', 'entry:aws-free-tier']);
  assert.deepEqual(find('undefined'), [], 'a missing description is not the text "undefined"');
});

// The same findings on the real collection. The build marks the cloud's
// words (featured, starters, Show more) with inCloud; an outline built before
// that only lists them, so mark them here the same way.
const cloudIds = new Set([...graph.featured, ...Object.values(graph.starters).flat(), ...graph.more]);
const builtCloud = Object.values(graph.nodes).some((node) => 'inCloud' in node);
const realIndex = indexDiscoveries(Object.values(graph.nodes).map((node) => builtCloud || !cloudIds.has(node.id) ? node : {...node, inCloud: true}));
const real = (query) => searchDiscoveries(realIndex, query).map((node) => node.id);
const rank = (query, id) => real(query).indexOf(id) + 1;
check('F67/F42 real: "copilot" lists GitHub Copilot and Microsoft Copilot in the first 3', () => {
  const top = real('copilot').slice(0, 3);
  assert.ok(top.includes('entry:github-copilot') && top.includes('entry:microsoft-copilot'), `first 3: ${top.join(', ')}; Microsoft Copilot is #${rank('copilot', 'entry:microsoft-copilot')}`);
});
check('F74 real: "rag" matches neither Paraguay nor The Pragmatic Engineer', () => {
  const found = real('rag');
  assert.ok(!found.includes('entry:paraguay-idb-ai-training-public-servants') && !found.includes('entry:the-pragmatic-engineer'), `first 5: ${found.slice(0, 5).join(', ')}`);
});
check('F12 real: "llama" puts Llama models first', () => {
  assert.equal(real('llama')[0], 'entry:llama-model', `Llama models is #${rank('llama', 'entry:llama-model')}`);
});
check('F23 real: the organization is in the first 3 for "aws", "amazon" and "mistral"', () => {
  for (const [query, id] of [['aws', 'organization:aws'], ['amazon', 'organization:aws'], ['mistral', 'organization:mistral-ai']]) {
    const at = rank(query, id);
    assert.ok(at >= 1 && at <= 3, `"${query}": ${id} is #${at}`);
  }
});
const builtMakers = Object.values(graph.nodes).some((node) => node.makers?.length);
if (builtMakers) check('F70 real: "anthropic" finds the organization, then Claude and Claude Code', () => {
  const found = real('anthropic');
  assert.equal(found[0], 'organization:anthropic-and-claude');
  assert.deepEqual(found.slice(1, 3).sort(), ['entry:claude', 'entry:claude-code'], `first 3: ${found.slice(0, 3).join(', ')}`);
});
check('real: the find-box journeys the e2e tests take keep their results', () => {
  assert.equal(real('Cursor')[0], 'entry:cursor', 'the tool before its same-named organization');
  assert.equal(real('ChatGPT')[0], 'entry:chatgpt');
  assert.ok(real('agent').length > 24, '"agent" still needs a "Show more matches" page');
  assert.ok(real('CMU 11-768').includes('entry:cmu-11-768-ai-agents'));
});

if (failures.length) {
  console.error(`Explore search: ${failures.length} check(s) failed.\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Explore search passed: distinct C/C++/C#/.NET/Node.js, aliases, accents, prefixes, strict multi-word queries; real C++ course first of ${actual.length} matches; cloud words, then tools and organizations; word starts; makers and titles; Llama models first${builtMakers ? '; "anthropic" finds Claude' : ' (outline has no makers yet: the real "anthropic" check runs after the next build)'}${builtCloud ? '' : ' (cloud words marked from the outline lists)'}.`);
