/**
 * Wraps @docusaurus/theme-classic's navbar item types with the site's own
 * (2026-11-20): `custom-repoLink`, the repository's mark at the right end of
 * the desktop header (src/components/RepoLink). A custom type rather than an
 * `href` item, because the phone drawer repeats every `href` item as a
 * shortcut row (src/theme/Navbar/MobileSidebar/PrimaryMenu); the drawer
 * names the repository in a row of its own instead.
 */
import ComponentTypes from '@theme-original/NavbarItem/ComponentTypes';
import RepoNavbarItem from '@site/src/components/RepoLink';

export default {
  ...ComponentTypes,
  'custom-repoLink': RepoNavbarItem,
};
