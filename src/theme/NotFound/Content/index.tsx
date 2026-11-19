import {useEffect, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {PageMetadata} from '@docusaurus/theme-common';
import Comic from '@site/src/components/Comic';
import MaterialSearch from '@site/src/components/MaterialSearch';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import TrailingArrow from '@site/src/components/TrailingArrow';
import {SUBJECTS, type SubjectId} from '@site/src/data/siteNav';
import styles from './styles.module.css';

/**
 * The stock 404 says "We could not find what you were looking for. Please
 * contact the owner of the site that linked you to the original URL and let
 * them know their link is broken." — and nothing else.
 *
 * Measured 2026-09-10 by walking the site as a newcomer: that is wrong about
 * who is standing there. The reader who arrives here has usually mistyped or
 * guessed a short URL, not followed a stale link from somewhere else. `/learn`,
 * `/tools` and `/glossary` were all live guesses that 404'd (they now redirect),
 * and there will always be more. Telling that reader to go and email a third
 * party is a dead end dressed as advice.
 *
 * So this page does what every other overview on this site does: it names the
 * routes. The site search, the header's seven places, and the one page that
 * exists for being stuck.
 *
 * And it says so with the project's own comic (2026-10-17): the robot handing
 * a lost learner a map is this page's whole advice in one picture. From 768px
 * only, and never downloaded below that (src/components/Comic).
 *
 * In the site's frame since 2026-10-27: the shared header and the search
 * field itself rather than a link to the search page (the homepage's plain
 * GET form, so it works without JavaScript).
 *
 * Since 2026-11-11 it uses what the reader typed: the search field holds the
 * words of the address that was not found ("/claude-code" → "claude code"),
 * so pressing Enter is usually the way back; the places under it are the
 * header's seven, in its order, instead of four maps; and the comic stands
 * beside the text column instead of at the far edge of the page.
 */

/**
 * One line for each of the header's seven places (DESIGN §1.1). Their names,
 * addresses and order are the navigation's own (src/data/siteNav.ts), so a
 * renamed or moved subject changes here too; only the lines live here.
 */
const PLACE_LINES: Record<SubjectId, ReactNode> = {
  start: <Translate id="notFound.place.start.what">The free guided path, for someone new to coding.</Translate>,
  tools: <Translate id="notFound.place.tools.what">Which AI coding tool to start with, by the job you have.</Translate>,
  learn: <Translate id="notFound.place.learn.what">Courses, lessons, books and practice, by level, cost and language.</Translate>,
  people: <Translate id="notFound.place.people.what">Who publishes about this work, and where.</Translate>,
  opportunities: (
    <Translate id="notFound.place.opportunities.what">
      Free and low-cost access, programs and funding, by what you need and where you live.
    </Translate>
  ),
  explore: <Translate id="notFound.place.explore.what">Start from a word you know and see where it sits in the field.</Translate>,
  landscape: <Translate id="notFound.place.landscape.what">Every tool, learning resource and opportunity on one page.</Translate>,
};

/**
 * The words in the address that was not found: its last part, without the
 * punctuation of an address ("/docs/tools/claude-code.html" → "claude
 * code"). Empty for the 404 page's own address.
 */
export function wordsOfMissingPath(pathname: string, baseUrl: string): string {
  const path = pathname.startsWith(baseUrl) ? pathname.slice(baseUrl.length) : pathname;
  const last = path.split('/').filter(Boolean).pop() ?? '';
  let decoded = last;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    // A malformed escape is searched as typed.
  }
  const words = decoded
    // A page's file extension is not a word the reader meant (review round
    // 1: ".md" was searched as "md"). Only the extensions of web pages and
    // documents: a version such as "gpt-4.5" or a name such as "node.js"
    // keeps its last part.
    .replace(/\.(html?|mdx?|php|aspx?|jsp|cgi|txt)$/i, '')
    .replace(/[-_+.~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return /^404$/.test(words) ? '' : words;
}

export default function NotFoundContent({className}: {className?: string}): ReactNode {
  // The tab title, here rather than only in NotFound: a missing path under
  // /docs/ renders this content inside the docs layout, without NotFound, and
  // kept the site's own title — so the route announcer said "AI Coding for
  // All" over "We can't find that page" (icons judge D8).
  const title = translate({
    id: 'notFound.title',
    message: 'Page not found',
  });
  // Read in the browser: one 404.html answers every missing address, so the
  // server cannot know it. An untouched field takes the words when they
  // arrive (a value, so nothing moves); one the reader typed in keeps theirs.
  const {siteConfig} = useDocusaurusContext();
  const [missing, setMissing] = useState('');
  useEffect(() => {
    setMissing(wordsOfMissingPath(window.location.pathname, siteConfig.baseUrl));
  }, [siteConfig.baseUrl]);
  return (
    <main className={clsx(styles.main, className)}>
      <PageMetadata title={title} />
      <PageFrame>
        <PageHeader
          title={<Translate id="notFound.heading">We can’t find that page</Translate>}
          lead={
            <Translate id="notFound.lede.v2">
              There’s no page at this address. Most often it was mistyped or
              guessed — nothing is wrong on your end.
            </Translate>
          }
        />
        <div className={styles.body}>
          <div className={styles.ways}>
            {/* Search first: a reader who mistyped an address usually knows
                the word they wanted, and it is already in the field. */}
            <MaterialSearch id="not-found-search" className={styles.search} defaultValue={missing} />
            <h2 className={styles.heading}>
              <Translate id="notFound.placesLabel">Or go to</Translate>
            </h2>
            <ul className={styles.places} role="list">
              {SUBJECTS.map((place) => (
                <li key={place.id}>
                  <Link to={place.to}>{place.label}</Link>
                  <span className={styles.what}>{PLACE_LINES[place.id]}</span>
                </li>
              ))}
            </ul>
            <p className={styles.more}>
              <Translate id="notFound.stuckLabel.v2">Stuck on a problem instead?</Translate>{' '}
              <Link to="/docs/help">
                <TrailingArrow
                  text={translate({id: 'notFound.help.v2', message: 'Get help'})}
                  className={styles.helpArrow}
                />
              </Link>
              {' · '}
              <Translate id="notFound.startLabel.v2">Or start again from</Translate>{' '}
              <Link to="/">
                <Translate id="notFound.home.v2">the home page</Translate>
              </Link>
              .
            </p>
          </div>
          <figure className={`hub-comic-frame ${styles.comic}`}>
            <Comic
              src="/img/figures/dont-understand--ask-for-the-map.webp"
              width={760}
              height={950}
              minWidth={768}
              alt={translate({
                id: 'notFound.comic.alt',
                message:
                  'A learner faces a towering wall of 200 lines of code while the AI robot offers a small route map.',
              })}
            />
            <figcaption>
              <Translate id="notFound.comic.caption">
                Ask for the map before the streets.
              </Translate>
            </figcaption>
          </figure>
        </div>
      </PageFrame>
    </main>
  );
}
