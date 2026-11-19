import {useLocalPathname} from '@docusaurus/theme-common/internal';
import {subjectOf, type Subject} from '@site/src/data/siteNav';
import {useIsNotFound} from '@site/src/theme/NavbarItem/notFound';

/**
 * The subject the current page sits in (src/data/siteNav.ts), and the page's
 * local path. Null on the homepage, /search and a page that does not exist:
 * a mistyped /docs/tools/editors/cursr starts like a Tools page and is not
 * one (src/theme/NavbarItem/notFound.ts).
 */
export function useSubject(): {subject: Subject | null; pathname: string} {
  const raw = useLocalPathname();
  const notFound = useIsNotFound();
  const pathname = raw.length > 1 ? raw.replace(/\/+$/, '') : raw;
  return {subject: notFound ? null : subjectOf(pathname), pathname};
}
