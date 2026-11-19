import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import explorePages from './plugins/explore-pages.js';
import {mapShowHeadScript} from './src/lib/mapShow';
import {remarkToolExperience} from './plugins/lib/tool-experience';
import redirectsData from './data/redirects.json';
import {FOOTER_COLUMNS, SUBJECTS, litRegex} from './src/data/siteNav';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

// English-only since 2026-07-25. The site previously shipped Kiswahili and
// Simplified Chinese locale trees under a fallback-only model: a handful of
// reviewed translations, with every other page served in English behind a
// language notice. Maintaining that cost a per-locale search index, a
// translation-drift validator, a Lunr-analyzer workaround, and a standing
// review debt — while browser translation now covers the whole site rather
// than the reviewed fraction. Readers are pointed at that instead.
// CONTRIBUTING.md ("Languages") says what bringing a locale back would take.

// The links the theme renders into the repository — "Source on GitHub" in the
// footer's legal line, and the "Edit this page" link on every doc page and
// post — are gated on this one flag. The repository is public, so it is true.
// Set it to false only if the repository stops being public: each of those
// links would then return 404 to every reader, and so would the issue-form
// and security-report links written into docs/help/report-a-problem.md, which
// would need rewording too. scripts/validate-build.mjs asserts that no
// repository link is rendered while it is false, so the two cannot drift.
const PUBLIC_REPO = true;
const REPO_URL = 'https://github.com/yueyueL/ai-coding-for-all';
// The site's path under its host; the navbar's lit rules are matched
// against full pathnames, so they need it too.
const BASE_URL = '/ai-coding-for-all/';

const config: Config = {
  title: 'AI Coding for All',
  tagline:
    'A trusted AI coding landscape: find a starting point, then see the whole field.',
  favicon: 'img/favicon.ico',

  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  url: 'https://yueyuel.github.io',
  baseUrl: BASE_URL,

  // GitHub pages deployment config.
  organizationName: 'yueyueL',
  projectName: 'ai-coding-for-all',
  trailingSlash: false,

  // The dev-only "your site is not loading its assets" banner ships a small
  // inline script to every production page. The baseUrl above is correct and
  // verified by the deploy, so the check only costs bytes on the slow phones
  // this site is built for.
  baseUrlIssueBanner: false,

  // GitHub Pages also serves each page at its physical `.html` path
  // (/landscape.html beside /landscape). Those URLs match no route, which
  // made React hydration fail and render every page twice, the visible copy
  // dead. This strips the extension before React reads the URL.
  // routeAnnouncer names the new page to a screen reader after a link
  // changes it without a reload (see the file).
  clientModules: [
    './src/clientModules/normalizeHtmlUrls.ts',
    './src/clientModules/noViewportPrefetch.ts',
    './src/clientModules/routeAnnouncer.ts',
  ],

  // The three maps' "Show: Names · Icons only" choice, replayed from
  // localStorage onto <html> before the first paint, as the theme script does
  // for data-theme. On every page, not only the maps: a reader can arrive
  // anywhere and reach a map by client-side navigation, which keeps <html>'s
  // attributes. About 230 characters; src/lib/mapShow.ts writes it from the
  // same constants the switch uses, and scripts/test-map-show.mjs runs it.
  headTags: [{tagName: 'script', attributes: {}, innerHTML: mapShowHeadScript()}],

  onBrokenLinks: 'throw',
  // Homepage and footer deep-link into doc headings (e.g. the student path
  // anchor in learning-paths.md), so a silently broken anchor is a broken
  // funnel. Fail the build instead of warning.
  onBrokenAnchors: 'throw',

  // English only. See the note at the top of this file for why, and
  // CONTRIBUTING.md for what adding a locale back would involve.
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
    localeConfigs: {
      en: {label: 'English'},
    },
  },

  // Mermaid powers the category-overview diagrams (tool landscape, access
  // decision flows) without any images or external requests.
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },

  // Offline-capable local search — no external service and no reader data
  // sent to a hosted search provider. The local wrapper keeps a complete
  // "Everywhere" index while giving each docs section a much smaller index for
  // the navbar; it also removes duplicated navigation prose after indexing.
  themes: [
    '@docusaurus/theme-mermaid',
    [
      './plugins/scalable-search.js',
      {
        hashed: true,
        language: ['en'],
        // Blog (Updates) is excluded from full-text search: dated release
        // notes are the lowest-value surface for someone trying to find a
        // durable lesson, tool, resource, or opportunity.
        indexBlog: false,
        // Large code listings plus repeated rendered UI blocks do not help
        // readers find the page. Headings, descriptions, article prose,
        // tables, and inline code stay searchable.
        ignoreCssSelectors: [
          'pre',
          // Navigation and metadata remain visible on every page, but adding
          // the same labels and helper copy to hundreds of full-text entries
          // creates noisy matches and large posting lists. Page titles,
          // descriptions, headings, and article prose remain indexed.
          '.resource-meta',
          '.related-learning',
          '.guided-path-progress',
          // The reader's phone outline stays in HTML; its repeated link labels
          // must not precede useful article prose in search snippets.
          '[data-mobile-doc-outline]',
          // This generated control note stays readable without scripting.
          // Select noscript itself: its children are raw text to the parser.
          'noscript[data-search-control]',
          '.copy-page-actions',
          // The line back to an area's /explore guide that closes each
          // TOPIC_ROUTES page (src/components/AreaGuideBacklink): the same
          // helper sentence on 17 pages, and the guides are indexed as pages
          // of their own.
          '.area-guide-link',
          '.tool-experience',
          // One generated catalogue card per entry. On the two shelf pages
          // that are not link-list landing pages — docs/learn/where-to-learn
          // and docs/learn/university-ai-coding-courses — the cards WERE the
          // Learning-resources shard: 841,547 characters, 71.5% of its body
          // text, for 567 directory-only rows, none of it on screen until a
          // reader opens a <details>. This restores a policy the catalogue
          // already wrote down: addLandscapeEntryDocuments in
          // plugins/scalable-search.js indexes a catalogue row by NAME and
          // never by summary, because the summary is the landscape filter's
          // job. The 26 landing pages that mount the same component already
          // lose this text another way (landingPageUrls drops their body
          // partition); this makes the rule the same on every page.
          // WHAT IT COSTS: those 567 names stop matching in the navbar inside
          // the Learning pillar. The reader gets "No results" and the
          // 'See all results outside "Learning resources"' link, which reaches
          // the row's own /landscape?q=<name> record in the root index. Their
          // summaries and evidence quotes were searchable nowhere else and are
          // now searchable nowhere (learn body partition 8,964 -> 3,994 lunr
          // terms). Each row still has its page-local anchor #shelf-entry-<id>,
          // which ShelfLandscape opens and scrolls to on hashchange.
          '.shelf-entry',
          // Interface text is not content (2026-11-11). A shelf's filter bar
          // rendered its labels and every option as one run of words —
          // "SearchCostAnyFreeFree tierFreemium…TopicAnyAI agents (139)…" —
          // and a developer on that day's visitor journey met it as a search
          // snippet on eight pages. Its controls carry no prose; neither does
          // any select or button an article mounts.
          '[data-shelf-filter-bar]',
          'select',
          'button',
        ],
        docsRouteBasePath: '/docs',
        highlightSearchTermsOnTargetPage: true,
      },
    ],
  ],

  plugins: [
    // Feeds the local-page inventory and the canonical /landscape merge from
    // doc frontmatter at build time, so neither surface drifts from the docs.
    './plugins/materials-index.js',
    // /made-by pages. Reads the materials-index join after contentLoaded;
    // do not register this before that plugin.
    './plugins/entity-pages.js',
    // The /docs/learn and /docs/opportunities overview sections, projected
    // from the rows /learning and the Opportunity Navigator filter. Reads the
    // materials-index output like entity-pages, so it comes after it.
    './plugins/pillar-overviews.js',
    // /explore pages: one model (plugins/lib/explore-model.js), and the
    // routes of every view in plugins/explore-views/ (one file per view).
    // Reads the materials-index output like entity-pages, so it comes after
    // it. Registered only while a view exists: a registered plugin is listed
    // in the site metadata every page's main bundle carries, so an empty one
    // would change every page and add nothing. scripts/test-explore.mjs holds
    // the two in step.
    ...(explorePages.VIEWS.length > 0 ? ['./plugins/explore-pages.js'] : []),
    './plugins/tool-experiences.js',
    './plugins/explore-details.js',
    // A catalogue row's one-line summary for the search results page, in
    // small chunks fetched for the rows on screen: the search index carries
    // names only, to keep its download inside its budget.
    './plugins/search-entry-lines.js',
    // /closing-soon (every dated window, soonest first), /new (the month of
    // additions up to the newest one), the homepage's "What's new" strip and
    // a calendar file per window. Reads the materials-index output, so it
    // comes after it; reads no clock.
    './plugins/time-pages.js',
    // Splits data/people.json for /people (slim eager payload + deferred
    // evidence chunk) and writes the no-JS evidence appendix at
    // /people/evidence/ in postBuild. Independent of the two plugins above.
    './plugins/people-evidence.js',
    // The Opportunity Navigator's audience pages and front-door data, and the
    // Language Navigator's per-language homes (discovery round, 2026-10-30).
    // Both read the materials-index, tool-experiences and people-evidence
    // outputs in allContentLoaded, so they come after those plugins.
    './plugins/opportunity-pages.js',
    './plugins/language-homes.js',
    // Writes /llms.txt (curated index), /llms-full.txt (ingest dump), and a
    // Markdown twin next to every published doc route. Never hand-written.
    './plugins/llms-txt.js',
    // Writes /build-info.json and stamps <meta name="build-sha"> on every page
    // so the deployed revision can be checked from outside. Read after every
    // deploy by scripts/smoke-deployment.mjs.
    './plugins/build-info.js',
    [
      '@docusaurus/plugin-client-redirects',
      {
        // 2026-07 restructure, in two waves: (1) tools moved from Learn into
        // their own section and Opportunities regrouped; (2) Tips dissolved
        // into Skills / Resources / Opportunities, hands-on pages moved to
        // Tutorials, and programs split into fellowships vs competitions.
        // Every URL that was ever live redirects to its final home.
        //
        // The list is data/redirects.json, each entry with the reason it
        // exists (moved out of this file on 2026-11-01, so a page move is a
        // data edit). Only `from` and `to` reach the plugin; its options
        // accept nothing else. scripts/fixtures/redirect-contract.json pins
        // the canonical merges it must keep, and validate:redirects proves
        // every stub one hop from a live page.
        redirects: redirectsData.redirects.map(({from, to}) => ({from, to})),
        // Entries moved from flat section folders into subcategories
        // (e.g. /docs/learn/ollama -> /docs/learn/tools/ollama).
        // Keep the old flat URLs working, including for entries that have
        // since moved into the Tools section.
        createRedirects(existingPath: string) {
          const redirects: string[] = [];

          // The site served /sw/* and /zh-Hans/* until 2026-07-25. Those URLs
          // were never in the sitemap (checked: 424 entries, zero
          // locale-prefixed), so search engines were not sent there — but a
          // bookmark or a shared link would now hard-404. Send every old
          // locale URL to its English twin, which is what a fallback-only
          // locale was already serving for most pages.
          redirects.push(`/sw${existingPath}`, `/zh-Hans${existingPath}`);

          // hosting-deployment/ and backend-data/ moved from Opportunities to
          // Tools on 2026-07-25: you sign into Vercel or Supabase, you do not
          // qualify for them, so they belong on the software shelf. Both were
          // linked from ~40 pages and are the answer to "where do I put my
          // app", so the old URLs keep working.
          const movedToTools = existingPath.match(
            /^\/docs\/tools\/(hosting-deployment|backend-data)(\/.*)?$/,
          );
          if (movedToTools) {
            redirects.push(
              `/docs/opportunities/${movedToTools[1]}${movedToTools[2] ?? ''}`,
            );
          }

          const match = existingPath.match(
            /^\/docs\/(learn|opportunities|tools)\/[^/]+\/(.+)$/,
          );
          if (match && !existingPath.includes('/category/')) {
            redirects.push(`/docs/${match[1]}/${match[2]}`);
            // Former learn/tools entries also had /docs/learn/<name> aliases.
            if (match[1] === 'tools') {
              redirects.push(
                `/docs/learn/${match[2]}`,
                `/docs/learn/tools/${match[2]}`,
              );
            }
          }
          return redirects;
        },
      },
    ],
  ],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          remarkPlugins: [remarkToolExperience],
          editUrl: PUBLIC_REPO ? `${REPO_URL}/tree/main/` : undefined,
          showLastUpdateTime: false,
          // Every tag must be declared in docs/tags.yml so the level/cost
          // taxonomy stays consistent. Unknown tags fail the build.
          onInlineTags: 'throw',
        },
        blog: {
          routeBasePath: 'updates',
          blogTitle: 'Updates',
          // What the feed is, from its own posts (2026-11-11): every one is
          // about a free tier, a price, a closure or a re-check. It read
          // "News on new AI models, tools, and releases", which none is.
          blogDescription:
            'What changed in free and affordable access to AI coding tools — new free tiers, price changes, closures and re-checked entries — posted when enough has changed.',
          blogSidebarTitle: 'Recent updates',
          blogSidebarCount: 20,
          showReadingTime: true,
          feedOptions: {
            type: ['rss', 'atom'],
            xslt: true,
          },
          editUrl: PUBLIC_REPO ? `${REPO_URL}/tree/main/` : undefined,
          onInlineTags: 'throw',
          onInlineAuthors: 'throw',
          onUntruncatedBlogPosts: 'throw',
        },
        theme: {
          // shelf-glyphs.css: the icons a row without a logo draws (src/lib/entryGlyph.ts).
          customCss: ['./src/css/custom.css', './src/css/shelf-glyphs.css'],
        },
        // A sitemap should not advertise a page that asks crawlers to skip it.
        // /search is an internal search-results route with no content of its
        // own; it carries `noindex, follow` and was in the sitemap anyway.
        //
        // NOT excluded, though they deserve to be: /updates/authors and
        // /updates/tags are blog scaffolding over seven posts, measured on
        // 2026-09-07 at 39 and 75 characters of main text, and /updates/tags
        // holds the only duplicate title on the site (with /docs/tags, both
        // "Tags | AI Coding for All"). Neither `'/updates/tags'` nor
        // `'/updates/tags/**'` removes them — the pattern that works for
        // /search does not match a blog plugin route — so they stay for now
        // rather than being removed by a bigger change made at speed.
        sitemap: {
          ignorePatterns: ['/search'],
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    // Diagrams used Mermaid's default lavender, which matched no other
    // surface here. `neutral` in light and `dark` in dark are Mermaid's own
    // schemes, so each keeps its own contrast — a hand-tuned themeVariables
    // block cannot, because Docusaurus applies one options object to both,
    // and the light palette leaked into dark mode: dark-grey edge labels on a
    // near-black page, effectively invisible. Only typography and spacing are
    // set here, where one value is correct in both schemes.
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
      options: {
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
        flowchart: {
          curve: 'basis',
          nodeSpacing: 40,
          rankSpacing: 46,
          padding: 12,
          useMaxWidth: false,
        },
      },
    },
    // Social card for link previews (og:image / twitter:image).
    image: 'img/og-card.png',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    // Edge labels are set from CSS custom properties in src/css/custom.css, not
    // here. `themeVariables` is a single global object with no light/dark split,
    // so the previous `edgeLabelBackground: '#30363d'` — measured 2026-07-25 on
    // the *dark* theme, where it is correct at roughly 8:1 — was also applied in
    // light mode, rendering Mermaid's own #333333 label text on a near-black
    // chip at 1.04:1. That made all 31 edge labels on the site invisible to
    // every light-mode reader and produced 62 of the site's 68 axe violations
    // (measured 2026-07-28 across 852 page-variants). The labels on the arrows
    // are content, not decoration, so they are now themed per color mode.
    navbar: {
      // Keep the header compact on small laptops. The full mission remains in
      // the page title, homepage h1, and site metadata.
      title: 'AI Coding for All',
      logo: {
        // Decorative: the site title is rendered right next to the logo,
        // so an empty alt avoids screen readers announcing it twice.
        alt: '',
        src: 'img/logo.svg',
      },
      // Seven plain links, by subject (2026-11-11): the words a visitor came
      // for, each to one front door, each lit on its own pages and nowhere
      // else. Labels, routes and the lit rule are src/data/siteNav.ts, which
      // the drawer, the footer, the tab rows and the breadcrumbs also read.
      // "Browse" and its panel are gone: it held fifteen doors behind a word
      // that named none of them, and was lit on two thirds of the site.
      // No GitHub item, though the repository is public (2026-11-19): measured
      // with one, the bar took three rows instead of two at 997px with 200%
      // text, and the phone drawer (which repeats the bar's external links)
      // grew a seventh shortcut. The footer's legal line and every page's
      // "Edit this page" link into the repository instead.
      items: SUBJECTS.map((subject) => ({
        to: subject.to,
        label: subject.label,
        position: 'left' as const,
        activeBaseRegex: litRegex(subject.id, BASE_URL),
      })),
    },
    footer: {
      style: 'light',
      // The sitemap in the header's own subjects and order (2026-11-11):
      // src/data/siteNav.ts FOOTER_COLUMNS, so a reader learns one model.
      links: FOOTER_COLUMNS.map((column, index) => ({
        title: column.title,
        items: [
          ...column.links.map((link) => ({
            label: link.label,
            // A served file (the feed) is not a route the router knows.
            to: link.file ? `pathname://${link.to}` : link.to,
          })),
          ...(index === FOOTER_COLUMNS.length - 1
            ? [
                // A new /explore view's door, from its own file
                // (plugins/explore-views/<id>.js `footer`), until the nav
                // data places it; the landing's is already above.
                ...explorePages.FOOTER_LINKS.filter(
                  (door) => !column.links.some((link) => link.to === door.to),
                ),
              ]
            : []),
        ],
      })),
      // What the site is and its one policy, once, under every page: the
      // footer's only sentence used to be "Built with Docusaurus". The
      // sentence is the homepage's own ("A free, source-checked guide …")
      // and the policy How we verify's ("No paid placement", "never paid
      // for"); the homepage's maps line no longer repeats it (2026-10-27).
      // Rendered as HTML by the theme, so the paragraph breaks are markup.
      // The repository is linked here, in the legal line, rather than as
      // footer links: on a phone any link added to the last group costs a
      // 44px row and took the footer past one screen (850px at 390,
      // measured 2026-11-19); in this line it costs at most one 20px line.
      copyright: `<p class="hub-footer-purpose">AI Coding for All is a free, source-checked guide to learning to build software with AI. Nobody can pay to be listed or featured.</p><p class="hub-footer-legal">Copyright © ${new Date().getFullYear()} AI Coding for All contributors. Code: MIT. Content: CC BY 4.0. Built with Docusaurus.${PUBLIC_REPO ? ` <a href="${REPO_URL}">Source on GitHub</a>.` : ''}</p>`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.vsDark,
      /**
       * prism-react-renderer bundles 53 grammars and none of these is among
       * them, so every one of these fences rendered as flat grey text — 85
       * ```bash blocks across the tutorials, plus the .env, .gitignore,
       * PowerShell and batch examples. The tutorials are the pages where a
       * reader is copying commands, which is exactly where the highlighting
       * earns its keep.
       *
       * `ini` is here because it is the grammar that renders KEY=value, which
       * is what our .env examples are; re-spelling a fence to ini without
       * loading it would change nothing.
       *
       * validate-content.mjs computes the allowed fence vocabulary from THIS
       * list plus the bundled grammars, so adding a language here is how a
       * new fence spelling gets authorised.
       */
      additionalLanguages: ['bash', 'powershell', 'batch', 'ignore', 'ini'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
