/** Keep technical identities (C++, C#, .NET, Node.js) distinct while folding
 * case, accents and ordinary word separators. No query-specific aliases. */
export function discoverySearchText(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}+#.]+/gu, ' ').trim();
}

// A query word matches where a word starts, so "rag" does not match inside
// Paraguay or Pragmatic. Scripts written without spaces between words have no
// word starts to find; there (and in Arabic, whose articles and prepositions
// join the word) a word matches anywhere, as before.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Arabic}]/u;
const continuesWord = (char: string | undefined) => !!char && /[\p{L}\p{N}]/u.test(char) && !UNSPACED.test(char);

/** 2 when `word` is a whole word of `text`, 1 when it only starts one
 * (a name still being typed), 0 when it starts none. A word ends at a space,
 * at the end, or at a sentence's last full stop; llama.cpp and Node.js stay
 * one word, though "cpp" and "js" start words inside them. */
function wordAt(text: string, word: string): 0 | 1 | 2 {
  const anywhere = !continuesWord(word[0]) || UNSPACED.test(word);
  let found: 0 | 1 = 0;
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    if (!anywhere && continuesWord(text[at - 1])) continue;
    const end = at + word.length;
    if (end === text.length || text[end] === ' ' || (text[end] === '.' && (end + 1 === text.length || text[end + 1] === ' '))) return 2;
    found = 1;
  }
  return found;
}

/** The same text twice: as written, and with a word break inside CamelCase
 * names, so "gpt" and "rag" start words in ChatGPT and LightRAG. Only the
 * text as written makes a whole word: LlamaIndex is not the word "llama". */
function searchField(parts: (string | undefined)[], plain?: string) {
  const text = parts.filter((part): part is string => !!part).join(' ');
  const written = plain ?? discoverySearchText(text);
  return {plain: written, split: /\p{Ll}\p{Lu}/u.test(text) ? discoverySearchText(text.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')) : written};
}
function fieldMatch(field: ReturnType<typeof searchField>, word: string): 0 | 1 | 2 {
  return wordAt(field.plain, word) || (field.split !== field.plain && wordAt(field.split, word) ? 1 : 0);
}

// When names match equally, organizations lead the products and long-tail
// rows that carry their name ("aws", "amazon", "mistral"), then tools and the
// Hub's own ideas, then the long tail (courses, offers, guides, groups).
const KIND_RANK: Record<string, number> = {organization: 0, tool: 1, topic: 1, concept: 1, pillar: 1};

interface SearchableWord {
  id?: string;
  label: string;
  aliases?: string[];
  /** The item's own name when its cloud word renames it. */
  title?: string;
  /** The organizations that make it. */
  makers?: string[];
  /** A placeholder ships as ''; older or partial data may omit it. */
  description?: string;
  kind?: string;
  /** One of the cloud's own words: featured, starters or Show more. */
  inCloud?: boolean;
}
export function indexDiscoveries<T extends SearchableWord>(nodes: T[]) {
  return nodes.map((node, order) => {
    // An entry's canonical slug often carries its existing short identity:
    // the Visual Studio Code entry is `vs-code`, for example. This derives
    // an alias from the same entity instead of maintaining another word list.
    const entryName = node.id?.startsWith('entry:') ? node.id.slice(6) : null;
    const names = [...new Set([node.label, ...(node.aliases ?? [])].map(discoverySearchText))];
    // Ignore spacing only for a complete canonical name, alias or the item's
    // own title, never for unrelated words across the description.
    // Punctuation keeps its identity. IDs are complete identities only.
    // Letting their tokens influence prefix or prose matching could reorder
    // an ordinary partial-name query. A maker is never the item's identity.
    const identities = [...names, ...[node.title, entryName].filter((name): name is string => !!name).map(discoverySearchText)].map((name) => name.replace(/\s+/g, ''));
    // Strongest first: the item's names, then its own title and its makers,
    // then its description.
    const fields = [searchField([node.label, ...(node.aliases ?? [])], names.join(' ')), searchField([node.title, ...(node.makers ?? [])]), searchField([node.description])];
    return {node, order, names, identities, fields, inCloud: node.inCloud === true, kindRank: KIND_RANK[node.kind ?? ''] ?? 2};
  });
}

const DESCRIPTION = 2;
export function searchDiscoveries<T extends SearchableWord>(index: ReturnType<typeof indexDiscoveries<T>>, query: string): T[] {
  const normalized = discoverySearchText(query);
  if (!normalized) return [];
  const words = normalized.split(/\s+/);
  const identity = normalized.replace(/\s+/g, '');
  const ranked = [];
  for (const item of index) {
    const exact = item.identities.includes(identity);
    // Every word must match. The item's field is the weakest any word needed;
    // whole counts the words found as whole words there.
    let field = 0;
    let whole = 0;
    for (const word of words) {
      let found = -1;
      let match: 0 | 1 | 2 = 0;
      while (!match && ++found < item.fields.length) match = fieldMatch(item.fields[found]!, word);
      if (!match) { field = -1; break; }
      field = Math.max(field, found);
      if (match === 2) whole += 1;
    }
    if (field < 0 && !exact) continue;
    ranked.push({item, exact, field: Math.max(field, 0), whole, prefix: item.names.some((name) => name.startsWith(normalized))});
  }
  return ranked.sort((a, b) => Number(b.exact) - Number(a.exact)
    // A description never outranks a name, title or maker, even a cloud word's.
    || Number(a.field === DESCRIPTION) - Number(b.field === DESCRIPTION)
    || Number(b.item.inCloud) - Number(a.item.inCloud)
    || a.field - b.field
    // The kind preference sorts the long tail. Same-named twins (Cursor the
    // tool and Cursor the organization) keep their order, and the cloud's own
    // words are ordered by how closely their names match.
    || (a.exact || a.item.inCloud ? 0 : a.item.kindRank - b.item.kindRank)
    || b.whole - a.whole
    || Number(b.prefix) - Number(a.prefix) || a.item.order - b.item.order)
    .map(({item}) => item.node);
}
