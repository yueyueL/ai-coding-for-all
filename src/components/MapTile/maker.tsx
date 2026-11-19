/**
 * "Made by" on the maps' cards (round 3, 2026-10-27; convention 7).
 *
 * The cards said "Made by a product company" for Gemini, ChatGPT, Claude,
 * GitHub Copilot, Cursor, the Student Developer Pack and Colab, and the next
 * click — the entry page — said "Made by GitHub". Both now read from one
 * registry: the organization whose /made-by page lists the row's own page as
 * its own (plugins/entity-pages.js makersByPage, entity-makers.json), which
 * is what an entry page's header prints (ResourceMeta's useListedMaker). A
 * card names that organization and links to its page; a row the registry has
 * no organization for keeps its class ("Made by a university"). Only a row
 * with a page on this site can be in the registry, and it is keyed by that
 * page, so a map-only row always keeps its class.
 *
 * The record's own class decides first (refinement, 2026-10-27): every one of
 * the registry's organizations is a company, so a name is printed only when
 * the row says it is made by a product company. "Choosing an open coding
 * model" is our dated guide to Ollama's library (made_by: open-project);
 * Ollama's /made-by page lists it, but Ollama did not make it, so its card
 * keeps "Made by an open project".
 */
import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import entityMakers from '@generated/entity-pages/default/entity-makers.json';
import {MADE_BY_PHRASES} from '@site/plugins/lib/made-by';

/** `orgs` holds each organization page's title ("Anthropic and Claude",
 * "Amazon and AWS"), which reads as two co-makers in "Made by …". `makers`,
 * when the registry carries it, is the maker's own name ("Anthropic"), and
 * wins; until then the title is printed, as the entry page prints it
 * (refinement 2026-10-27: the name is data, so it belongs with the
 * registry in plugins/entity-pages.js, not hard-coded here). */
type Registry = {
  orgs: Record<string, string>;
  pages: Record<string, string>;
  makers?: Record<string, string>;
};
const REGISTRY = entityMakers as Registry;

/** The registry's organization for a row's own page, if the row's own class
 * (made_by) says a product company made it. */
export function listedMaker(
  onSite: ReadonlyArray<{permalink: string}> | null | undefined,
  madeBy: string | null | undefined,
): {name: string; href: string} | null {
  if (madeBy !== 'product-company') return null;
  const page = onSite?.[0]?.permalink?.replace(/\/$/, '');
  const slug = page ? REGISTRY.pages[page] : undefined;
  const name = slug ? REGISTRY.makers?.[slug] ?? REGISTRY.orgs[slug] : undefined;
  return slug && name ? {name, href: `/made-by/${slug}`} : null;
}

/** "a university" — the class phrase, spelled out (made-by.js says why). */
export function makerClassPhrase(madeBy: string): string {
  return (MADE_BY_PHRASES as Record<string, string>)[madeBy] ?? `a ${madeBy.replace(/-/g, ' ')}`;
}

/**
 * "Made by GitHub" (the name linking to /made-by/github) where the row is a
 * product company's and the registry has its organization, else the class
 * ("Made by a product company"), else nothing.
 */
export function MadeBy({
  onSite,
  madeBy,
}: {
  onSite: ReadonlyArray<{permalink: string}> | null | undefined;
  madeBy: string | null | undefined;
}): ReactNode {
  const listed = listedMaker(onSite, madeBy);
  if (listed) {
    return (
      <>
        Made by{' '}
        <Link to={listed.href} data-map-maker="">
          {listed.name}
        </Link>
      </>
    );
  }
  return madeBy ? `Made by ${makerClassPhrase(madeBy)}` : null;
}
