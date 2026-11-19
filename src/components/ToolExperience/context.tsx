import {createContext, useContext} from 'react';
import type {GuideSlots} from '@site/src/components/ToolPage/guideSlot';

export interface ConnectedItem {
  id: string;
  label: string;
  href: string;
  kind: string;
  description?: string;
  cost?: string;
  logo?: string;
  eligibility?: string | null;
  format?: string;
  level?: string;
  costNote?: string;
  statusNote?: string;
  checked?: string;
  region?: string;
  languageCodes?: string[];
  lifecycle?: string;
  lifecycleDate?: string;
  /** Similar tools only: the catalogue facts the Compare table sets side by side. */
  facts?: CatalogueFacts;
  /** Similar tools only: the edge that put it in Compare — a pair made by hand
   * in Explore (either direction), a link in this guide, the same kind of tool
   * (catalogue track), or a shared topic — with its kind and the shared topic. */
  why?: {via: 'explore' | 'guide' | 'kind' | 'topic'; track?: string; topic?: string};
}
/** A catalogue row's reviewed, comparable fields (plugins/lib/tool-experience.js catalogueFacts). */
export interface CatalogueFacts {
  cost?: string;
  account?: string;
  region?: string;
  deployment?: string;
  inference?: string;
  level?: string;
  goodFor?: string;
  adoption?: {signal: string; value: number; url: string; checked?: string | null};
  /** The age its terms set, quoted from the tool guide's own `access`
   * (plugins/lib/tool-limits.js ageLimits): the Compare table's age row. */
  age?: string[];
  /** A neighbour's privacy terms (catalogue `links.privacy`) and the day its
   * guide's access was checked: the comparison's last two rows. */
  privacy?: string;
  checked?: string;
}
/** One step of the guided task, as its page names it, with that heading's id
 * (or its section's) on the task page. `quote` is a prompt the step quotes. */
export interface TaskStep {
  label: string;
  anchor?: string;
  quote?: string;
}
export interface ToolAbout {
  logo?: string;
  track?: string;
  landmark?: string;
  facts: CatalogueFacts;
  links: {kind: string; url: string}[];
  linksChecked?: string;
  topics: {id: string; label: string; href: string}[];
}
export interface ToolExperienceData {
  id: string;
  label: string;
  href: string;
  cost?: string | null;
  level?: string;
  /** The guide's `last_checked`. */
  checked?: string;
  first: (ConnectedItem & {time: string; device: string; status?: string | null; costText?: string | null; accountText?: string | null; steps?: TaskStep[]}) | null;
  /** The catalogue row behind the guide, for the About rail (absent on older data). */
  about?: ToolAbout;
  /** People whose recorded work covers this tool (data/people.json `covers`). */
  coveredBy?: {count: number; href: string; people: {id: string; name: string; role: string; languages: string[]; avatar?: string; href: string}[]};
  learning: ConnectedItem[];
  learningAll?: {href: string; count: number};
  evidence: ConnectedItem[];
  offers: ConnectedItem[];
  tools: ConnectedItem[];
  ideas: ConnectedItem[];
  people: ConnectedItem[];
  /** Set when the guide names nobody and these are its area's picks. */
  peopleArea?: string;
  areas: ConnectedItem[];
  /** The reviewed organization behind the tool, linking its /made-by page. */
  makers?: ConnectedItem[];
  ownAccess?: {label: string; href: string};
  discovery: string;
  /** Which tab each guide section is in (the MDX export `toolGuideSlots`,
   * joined here by src/theme/DocItem). */
  guideSlots?: GuideSlots;
}

export const ToolExperienceContext = createContext<ToolExperienceData | null>(null);
export const useToolExperience = () => useContext(ToolExperienceContext);
