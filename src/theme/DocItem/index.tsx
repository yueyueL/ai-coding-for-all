import {useMemo, type ReactNode} from 'react';
import OriginalDocItem from '@theme-original/DocItem';
import type {Props} from '@theme/DocItem';
import {ToolExperienceContext, type ToolExperienceData} from '@site/src/components/ToolExperience/context';
import type {GuideSlots} from '@site/src/components/ToolPage/guideSlot';

/** Per-document generated MDX export; no other tool's data is downloaded.
 * A tool guide also exports which tab each of its sections belongs in
 * (`toolGuideSlots`, plugins/lib/tool-experience.js). */
export default function DocItem(props: Props): ReactNode {
  const content = props.content as Props['content'] & {toolExperience?: ToolExperienceData | null; toolGuideSlots?: GuideSlots};
  const value = useMemo(
    () => (content.toolExperience ? {...content.toolExperience, ...(content.toolGuideSlots ? {guideSlots: content.toolGuideSlots} : {})} : null),
    [content.toolExperience, content.toolGuideSlots],
  );
  return <ToolExperienceContext.Provider key={content.metadata.id} value={value}>
    <OriginalDocItem {...props} />
  </ToolExperienceContext.Provider>;
}
