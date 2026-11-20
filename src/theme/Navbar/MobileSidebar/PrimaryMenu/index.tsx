import React, {type ReactNode, useId} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useThemeConfig} from '@docusaurus/theme-common';
import {useNavbarMobileSidebar} from '@docusaurus/theme-common/internal';
import NavbarItem, {type Props as NavbarItemConfig} from '@theme/NavbarItem';
import {SHORTCUTS, START_LINE, SUBJECTS} from '@site/src/data/siteNav';
import {RepoDrawerLink} from '@site/src/components/RepoLink';
import {useSubject} from '@site/src/lib/useSubject';
import styles from './styles.module.css';

/**
 * The phone drawer, in the header's model (2026-11-11): the beginner's door
 * as one full row, the six other subjects as boxes in the header's order,
 * then six shortcuts, one line each, and the source code on GitHub under them
 * (2026-11-20). Everything is on the first screen: the
 * drawer was nineteen rows in page-type groups (Maps, Guides, Finders &
 * dates, More to browse), 992px in a 783px sheet, with the last group below
 * the fold and no word for communities anywhere.
 *
 * Labels and routes are src/data/siteNav.ts, as the bar's and the footer's
 * are. A box is marked on every page of its subject, the way the bar lights
 * its item; a shortcut only on its own page.
 */
export default function NavbarMobilePrimaryMenu(): ReactNode {
  const {toggle} = useNavbarMobileSidebar();
  const {subject: current, pathname} = useSubject();
  const lineId = useId();
  const [start, ...subjects] = SUBJECTS;
  // Links out of the site that the bar carries as `href` items, after the
  // shortcuts. It carries none at present: the repository's mark is a custom
  // item (src/theme/NavbarItem/ComponentTypes.tsx), named in its own row
  // below rather than as a seventh shortcut.
  const external = (useThemeConfig().navbar.items as NavbarItemConfig[]).filter(
    (item) => 'href' in item && typeof item.href === 'string',
  );
  const mark = (to: string, lit: boolean) => (lit ? (pathname === to ? 'page' : 'true') : undefined);
  return (
    <>
      <Link
        to={start.to}
        className={clsx('menu__link', styles.start, current === start && 'menu__link--active')}
        aria-current={mark(start.to, current === start)}
        aria-describedby={lineId}
        onClick={toggle}>
        <span className={styles.startName}>{start.label}</span>
        {/* Its description, not part of its name: the link is "Start here". */}
        <span className={styles.startLine} id={lineId} aria-hidden="true">
          {START_LINE}
        </span>
      </Link>
      <ul className={clsx('menu__list', styles.subjects)} aria-label="Subjects">
        {subjects.map((subject) => (
          <li className="menu__list-item" key={subject.id}>
            <Link
              to={subject.to}
              className={clsx('menu__link', current === subject && 'menu__link--active')}
              aria-current={mark(subject.to, current === subject)}
              onClick={toggle}>
              {subject.label}
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.title} id="hub-drawer-shortcuts">
        Shortcuts
      </p>
      <ul className={clsx('menu__list', styles.shortcuts)} aria-labelledby="hub-drawer-shortcuts">
        {SHORTCUTS.map((link) => (
          <li className="menu__list-item" key={link.to}>
            <Link
              to={link.to}
              className={clsx('menu__link', current && pathname === link.to && 'menu__link--active')}
              aria-current={current && pathname === link.to ? 'page' : undefined}
              onClick={toggle}>
              {link.label}
            </Link>
          </li>
        ))}
        {external.map((item, index) => (
          <NavbarItem mobile {...item} onClick={toggle} key={`external-${index}`} />
        ))}
      </ul>
      <RepoDrawerLink />
    </>
  );
}
