import {createContext, useContext, type ReactNode} from 'react';

/**
 * One tab's share of a tool guide (2026-11-11). plugins/lib/tool-experience.js
 * wraps each guide section in <GuideSlot slot="…"> by its heading
 * (plugins/lib/tool-guide-slots.js); the tool page renders the guide once per
 * panel inside a provider naming that panel's slot, and each section draws
 * only in its own. No wrapper element: a section's heading and paragraphs
 * stay siblings in the panel, as the search index reads them.
 *
 * Outside a tool page (a guide with no tool data) there is no provider, and
 * every section renders in place.
 */
export const GuideSlotContext = createContext<string | null>(null);

export interface GuideSlots {
  /** The slots this guide has sections in, in order of first appearance. */
  slots: string[];
  /** Each H2's id and its slot, in the guide's order. */
  headings: {id: string; slot: string}[];
}

export default function GuideSlot({slot, children}: {slot: string; children?: ReactNode}): ReactNode {
  const shown = useContext(GuideSlotContext);
  return shown === null || shown === slot ? <>{children}</> : null;
}
