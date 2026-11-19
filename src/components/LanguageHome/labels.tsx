import type {ReactNode} from 'react';
import Translate from '@docusaurus/Translate';
import type {KindKey} from '@site/src/lib/languageHome';

/** What a learner wants to do, in the words the page uses for each kind of
 * help (the kinds themselves: plugins/lib/language-homes.js KINDS). */
export const KIND_LABELS: Record<KindKey, ReactNode> = {
  course: <Translate id="languageNav.kind.course">Full courses</Translate>,
  platform: <Translate id="languageNav.kind.platform">Course platforms & academies</Translate>,
  university: <Translate id="languageNav.kind.university">University classes</Translate>,
  watch: <Translate id="languageNav.kind.watch">Videos & podcasts</Translate>,
  read: <Translate id="languageNav.kind.read">Books, guides & lessons</Translate>,
  lookup: <Translate id="languageNav.kind.lookup">Docs & references</Translate>,
  practise: <Translate id="languageNav.kind.practise">Practice & projects</Translate>,
  ask: <Translate id="languageNav.kind.ask">Communities & Q&A</Translate>,
  programme: <Translate id="languageNav.kind.programme">Programmes with an intake</Translate>,
};

/** The same, lower-case, for "Not yet in Irish: full courses, …". */
export const KIND_WORDS: Record<KindKey, string> = {
  course: 'full courses',
  platform: 'course platforms and academies',
  university: 'university classes',
  watch: 'videos and podcasts',
  read: 'books, guides and lessons',
  lookup: 'docs and references',
  practise: 'practice and projects',
  ask: 'communities and Q&A',
  programme: 'programmes with an intake',
};
