/**
 * The kind words and filter names of both search surfaces, through the
 * site's translations (review 2, 2026-11-12). src/lib/searchKinds.ts keeps
 * the English words as plain data, because scripts import it and
 * `translate` needs the site; the components ask here instead. Each call is
 * written out, so `docusaurus write-translations` can extract it.
 */
import {translate} from '@docusaurus/Translate';
import type {FilterId, ResultKind} from './searchKinds';

let kindWords: Record<ResultKind, string> | undefined;
let filterWords: Record<FilterId, string> | undefined;

export function kindWord(kind: ResultKind): string {
  kindWords ??= {
    t: translate({id: 'search.kind.tool', message: 'Tool', description: 'What a search result is: a tool'}),
    z: translate({id: 'search.kind.organization', message: 'Organization', description: 'What a search result is: a company or organization'}),
    c: translate({id: 'search.kind.course', message: 'Course', description: 'What a search result is: a course'}),
    r: translate({id: 'search.kind.resource', message: 'Resource', description: 'What a search result is: a learning resource'}),
    o: translate({id: 'search.kind.opportunity', message: 'Opportunity', description: 'What a search result is: an opportunity (a programme, offer or event)'}),
    p: translate({id: 'search.kind.person', message: 'Person', description: 'What a search result is: a person'}),
    m: translate({id: 'search.kind.community', message: 'Community', description: 'What a search result is: a community'}),
    g: translate({id: 'search.kind.guide', message: 'Guide', description: 'What a search result is: a guide page'}),
    a: translate({id: 'search.kind.page', message: 'Page', description: 'What a search result is: another page of the site'}),
    definition: translate({id: 'search.kind.definition', message: 'Definition', description: 'What a search result is: a glossary definition'}),
  };
  return kindWords[kind];
}

export function filterWord(filter: FilterId): string {
  filterWords ??= {
    all: translate({id: 'search.filter.all', message: 'All', description: 'The /search kind filter: every result'}),
    tools: translate({id: 'search.filter.tools', message: 'Tools', description: 'The /search kind filter: tools'}),
    learning: translate({id: 'search.filter.learning', message: 'Learning', description: 'The /search kind filter: courses and learning resources'}),
    opportunities: translate({id: 'search.filter.opportunities', message: 'Opportunities', description: 'The /search kind filter: opportunities'}),
    people: translate({id: 'search.filter.people', message: 'People', description: 'The /search kind filter: people and communities'}),
    guides: translate({id: 'search.filter.guides', message: 'Guides', description: 'The /search kind filter: guide pages'}),
  };
  return filterWords[filter];
}
