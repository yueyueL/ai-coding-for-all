import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import {useLocation} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useIsomorphicLayoutEffect from '@docusaurus/useIsomorphicLayoutEffect';
import OriginalLayout from '@theme-original/Layout';
import type {Props} from '@theme/Layout';
import NoScriptNavigation from '@site/src/components/NoScriptNavigation';
import PillarNav from '@site/src/components/PillarNav';
import {navbarHeight} from '@site/src/lib/navbarHeight';

function stripTrailingSlash(pathname: string): string {
  return pathname.replace(/\/$/, '');
}

/** Keep the theme's sticky sidebars, outlines and anchors below a wrapped bar. */
function useNavbarHeight(): void {
  useIsomorphicLayoutEffect(() => {
    const navbar = document.querySelector<HTMLElement>('nav.navbar');
    if (!navbar) return;
    const style = document.documentElement.style;
    const previous = style.getPropertyValue('--ifm-navbar-height');
    const priority = style.getPropertyPriority('--ifm-navbar-height');
    // Only a height the styles do not already give (custom.css holds the
    // default; larger text or a wrapped bar differ): a custom property on
    // <html> restyles every element on the page, and writing it on every
    // arrival cost /people, with 33,000 elements, 250ms and more of
    // hydration (measured 2026-11-12).
    const measure = () => {
      const height = Math.ceil(navbar.getBoundingClientRect().height);
      if (height > 0 && navbarHeight() !== height) {
        style.setProperty('--ifm-navbar-height', `${height}px`);
      }
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(navbar);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      if (previous) style.setProperty('--ifm-navbar-height', previous, priority);
      else style.removeProperty('--ifm-navbar-height');
    };
  }, []);
}

/**
 * The local-search plugin renders its content directly inside Layout without a
 * main landmark. Add that landmark only for the search route; docs and custom
 * pages already provide their own main element. The comparison is against the
 * real route rather than a `/search` suffix, so a doc page or tag named
 * "search" cannot quietly produce a second main landmark.
 *
 * Search is also the one page with no server-rendered content, and the hub
 * recommends browsers that strip JavaScript (Opera Mini) to readers on slow
 * connections. Without a fallback those readers land on a blank page, so the
 * no-JS route out is stated here.
 */
export default function Layout({children, ...props}: Props): ReactNode {
  useNavbarHeight();
  const {pathname} = useLocation();
  const searchPath = useBaseUrl('/search');
  const isSearchPage =
    stripTrailingSlash(pathname) === stripTrailingSlash(searchPath);

  return (
    <OriginalLayout {...props}>
      <NoScriptNavigation />
      {/* The subject's tab row, on every page that has one, in one place:
          under the header and above whatever frame the page draws. It is a
          navigation landmark of its own, so "Skip to main content" passes
          it as it passes the header. */}
      <PillarNav />
      {isSearchPage ? (
        <main>
          <noscript>
            <div className="container margin-vert--lg">
              <div className="alert alert--warning">
                <p>
                  <Translate id="search.noscript.body">
                    Search needs JavaScript, which is off or blocked in this
                    browser. Everything on the site is still browsable without
                    it.
                  </Translate>
                </p>
                <p>
                  <Link to="/materials">
                    <Translate id="search.noscript.materials.v2">
                      Browse our pages by tag
                    </Translate>
                  </Link>
                </p>
              </div>
            </div>
          </noscript>
          {children}
        </main>
      ) : (
        children
      )}
    </OriginalLayout>
  );
}
