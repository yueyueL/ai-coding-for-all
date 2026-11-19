/**
 * Wraps @docusaurus/theme-classic's NavbarNavLink (2026-10-27 critique, fix 4)
 * so that no bar item is lit on a page that does not exist. Every item still
 * lights by its own rule everywhere else (its activeBaseRegex, from
 * src/data/siteNav.ts); see ./notFound.ts for why a 404 matched those rules
 * and how it is told apart.
 */
import React, {type ReactNode} from 'react';
import NavbarNavLink from '@theme-original/NavbarItem/NavbarNavLink';
import type {Props} from '@theme/NavbarItem/NavbarNavLink';
import {useIsNotFound} from './notFound';

const never = () => false;

export default function NavbarNavLinkWrapper(props: Props): ReactNode {
  const notFound = useIsNotFound();
  if (!notFound || props.href) {
    return <NavbarNavLink {...props} />;
  }
  const {activeBasePath: _base, activeBaseRegex: _regex, ...rest} = props;
  return <NavbarNavLink {...rest} isActive={never} />;
}
