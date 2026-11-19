import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import {SHORTCUTS, SUBJECTS} from '@site/src/data/siteNav';
import styles from './styles.module.css';

/**
 * The phone drawer cannot open without scripts. A native disclosure provides
 * the drawer's destinations on every page — the seven subjects, then its
 * shortcuts — from the same data (src/data/siteNav.ts), so there is no
 * second list to maintain. noscript keeps it out of the normal navigation and
 * accessibility tree when scripting is available.
 */
export default function NoScriptNavigation(): ReactNode {
  return (
    <noscript>
      <style>{`.navbar__toggle { display: none !important; }
        .navbar.navbar--fixed-top { position: static; }
        html { --ifm-navbar-height: 0px; }`}</style>
      <nav className={`container ${styles.navigation}`} aria-label="Site navigation without JavaScript">
        <details className={styles.disclosure}>
          <summary>
            <Translate id="navigation.noscript.menu">Site menu</Translate>
          </summary>
          <ul className={`menu__list ${styles.links}`}>
            {[...SUBJECTS, ...SHORTCUTS].map((link) => (
              <li className="menu__list-item" key={link.to}>
                <Link className="menu__link" to={link.to}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      </nav>
    </noscript>
  );
}
