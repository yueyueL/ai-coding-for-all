import React, {version, type ReactNode, useEffect, useState} from 'react';
import clsx from 'clsx';
import {ThemeClassNames} from '@docusaurus/theme-common';
import {
  useNavbarMobileSidebar,
  useNavbarSecondaryMenu,
} from '@docusaurus/theme-common/internal';
import {translate} from '@docusaurus/Translate';
import type {Props} from '@theme/Navbar/MobileSidebar/Layout';
import styles from './styles.module.css';

function inertProps(inert: boolean) {
  const isBeforeReact19 = Number.parseInt(version.split('.')[0]!, 10) < 19;
  if (isBeforeReact19) {
    return {inert: inert ? '' : undefined} as unknown as {inert: boolean};
  }
  return {inert};
}

function NavbarMobileSidebarPanel({
  children,
  inert,
}: {
  children: ReactNode;
  inert: boolean;
}): ReactNode {
  return (
    <div
      className={clsx(
        ThemeClassNames.layout.navbar.mobileSidebar.panel,
        'navbar-sidebar__item menu',
      )}
      aria-hidden={inert}
      {...inertProps(inert)}>
      {children}
    </div>
  );
}

export default function NavbarMobileSidebarLayout({
  header,
  primaryMenu,
}: Props): ReactNode {
  // The stock secondaryMenu prop adds a "Back to main menu" row. The
  // persistent section switch replaces that row while reusing its content.
  const {content: guideMenu} = useNavbarSecondaryMenu();
  const {shown} = useNavbarMobileSidebar();
  const [guideShown, setGuideShown] = useState(false);

  useEffect(() => {
    // A single site-menu default makes the same hamburger predictable on
    // maps and docs. The guide's full sidebar remains one explicit tap away.
    if (!shown || !guideMenu) setGuideShown(false);
  }, [shown, guideMenu]);

  return (
    <div
      className={clsx(
        ThemeClassNames.layout.navbar.mobileSidebar.container,
        'navbar-sidebar',
        styles.drawer,
      )}
      role={shown ? 'dialog' : undefined}
      aria-modal={shown ? true : undefined}
      aria-label={
        shown
          ? translate({
              id: 'theme.navbar.mobileSidebar.label',
              message: 'Site navigation',
            })
          : undefined
      }
      tabIndex={shown ? -1 : undefined}
      {...inertProps(!shown)}>
      {header}
      {guideMenu && (
        <div className={styles.switcher} role="group" aria-label="Navigation section">
          <button type="button" aria-pressed={!guideShown} onClick={() => setGuideShown(false)}>
            Site menu
          </button>
          {/* "In this section": it is a docs section's sidebar (Tools,
              Tutorials), and "guide" already names a page about one thing. */}
          <button type="button" aria-pressed={guideShown} onClick={() => setGuideShown(true)}>
            In this section
          </button>
        </div>
      )}
      <div
        className={clsx('navbar-sidebar__items', {
          'navbar-sidebar__items--show-secondary': guideShown,
        })}>
        <NavbarMobileSidebarPanel inert={guideShown}>
          {primaryMenu}
        </NavbarMobileSidebarPanel>
        <NavbarMobileSidebarPanel inert={!guideShown}>
          {guideMenu}
        </NavbarMobileSidebarPanel>
      </div>
    </div>
  );
}
