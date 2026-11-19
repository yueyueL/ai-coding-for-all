import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import Layout from '@theme/Layout';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import {LanguageAtlas, FullCatalogue} from '@site/src/components/LanguageHome/Atlas';
import {LanguageHome} from '@site/src/components/LanguageHome/Home';
import {useLanguageState} from '@site/src/components/LanguageHome/useLanguageState';
import {CODES, count, MULTILINGUAL_TOTAL} from '@site/src/components/LanguageHome/data';
import styles from './language-navigator.module.css';

/**
 * THE LANGUAGE NAVIGATOR (discovery round, 2026-10-30; DESIGN.md "Language
 * Navigator", decision A with B's two-tone coverage and "keep going in").
 *
 * It was a language select followed by resource listings: for Spanish one
 * Featured row, four rows "in our stated order" and "See the other matches
 * (139)" closed; for Irish four identical rows and an English exercise in a
 * grey box. A reader could not see what exists in their language, where to
 * begin, or what to do when we have found little.
 *
 * Now: no language chosen, an atlas of every language in its own name,
 * tiered by how much we have found, with a find box and the browser's
 * language offered after hydration (never a redirect). A language chosen,
 * a small home for it (src/components/LanguageHome/Home.tsx). The address is
 * what it always was — ?language=<code>, #language-results, #language-filter,
 * #language-all — plus #kind-<key> jump links and an optional ?also=<code>.
 *
 * Without JavaScript the server HTML is the atlas (every language a real
 * link) and the complete catalogue by kind of help, open: static hosting
 * cannot render ?language= on the server.
 */
export default function LanguageNavigator(): ReactNode {
  const {language, also, ready, choose, setAlso} = useLanguageState();
  const chosen = language !== 'any';
  return (
    <Layout
      title={translate({id: 'languageNav.meta.title.v2', message: 'Language Navigator'})}
      description={translate({
        id: 'languageNav.meta.description.v2',
        message:
          'Courses, lessons, communities and the people who teach coding and AI in your language, with an honest count of what we have found.',
      })}>
      <main className={styles.main}>
        <PageFrame>
          <PageHeader
            className={chosen ? styles.headerChosen : undefined}
            title={<Translate id="languageNav.title.v2">Learn in your language</Translate>}
            lead={
              <Translate id="languageNav.intro.v3">
                Courses, lessons and communities about coding and AI in your language, the people who teach in it,
                and an honest count of what we have found.
              </Translate>
            }
            meta={
              <p>
                <Translate
                  id="languageNav.meta.line"
                  values={{total: count(MULTILINGUAL_TOTAL), languages: count(CODES.length)}}>
                  {'{total} listings in {languages} languages besides English.'}
                </Translate>
              </p>
            }
          />
          <noscript>
            <style>{'[data-language-find], [data-language-also] { display: none !important; }'}</style>
            <p className={styles.noscript}>
              <Translate id="languageNav.noscript">
                Opening a language needs JavaScript, which is off or blocked in this browser. Everything we have
                found in other languages is listed below, by kind of help.
              </Translate>{' '}
              <a href="#language-all">
                <Translate id="languageNav.noscript.link">Go to the complete list</Translate>
              </a>
            </p>
          </noscript>
          {chosen ? (
            <LanguageHome code={language} also={also} choose={choose} setAlso={setAlso} />
          ) : (
            <>
              <LanguageAtlas choose={choose} />
              <div className={styles.method} data-language-choose="">
                <p>
                  <Translate id="languageNav.method.count">
                    We count a language only when the lessons, course or program itself is in it — not a translated
                    menu, and not an AI tool that accepts prompts in it. Counts are of listings, not of the lessons
                    inside a platform.
                  </Translate>{' '}
                  <Link to="/docs/start-here/how-we-verify#navigator-starts">
                    <Translate id="languageNav.method.how">How we count and choose</Translate>
                  </Link>
                </p>
                <p>
                  <Translate id="languageNav.method.guides">
                    Our own pages and guides are in English only, and translation quality varies; machine-translated
                    courses say so on their listing. The language guide covers browser translation, asking an AI tutor
                    in your language, and the gaps we haven’t solved yet.
                  </Translate>{' '}
                  <Link to="/docs/learn/collections/learn-in-your-language">
                    <Translate id="languageNav.method.guide">Open the language guide</Translate>
                  </Link>
                </p>
                <p>
                  <Translate id="languageNav.method.learning">
                    Prefer filters? The Learning map filters by language, level, cost and format together:
                  </Translate>{' '}
                  <Link to="/learning">
                    <Translate id="languageNav.method.learningLink">open the Learning map</Translate>
                  </Link>
                  .
                </p>
              </div>
              <FullCatalogue open={!ready} />
            </>
          )}
        </PageFrame>
      </main>
    </Layout>
  );
}
