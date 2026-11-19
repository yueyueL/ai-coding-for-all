/**
 * Our swizzled DocItem/Layout hands the phone's collapsible "On this page"
 * down to our swizzled DocItem/Content, which renders it after the title
 * instead of before it. Upstream's Props has no slot for that, so the two
 * halves of a change that lives entirely in this repo would not typecheck
 * against each other. This declares the one extra prop rather than casting
 * at the call site, so a rename breaks the build on both sides at once.
 */
import type {ReactNode} from 'react';

declare module '@theme/DocItem/Content' {
  interface Props {
    readonly mobileToc?: ReactNode;
  }
}
