import type {ReactNode} from 'react';
import Icon from '@site/src/components/Icon';

/**
 * A link's words and the arrow after them, with the arrow kept on the line of
 * the last word: the last word and the arrow are one unbreakable run, so a
 * link that wraps never leaves its arrow alone at the far edge of a column
 * (as an inline-flex link did on the homepage, review round 1, 2026-11-11).
 * The link around it is inline or inline-block, never flex.
 */
export default function TrailingArrow({
  text,
  size = 16,
  className,
}: {
  text: string;
  size?: number;
  /** The arrow's class: its spacing and its hover motion. */
  className?: string;
}): ReactNode {
  const cut = text.lastIndexOf(' ') + 1;
  return (
    <>
      {text.slice(0, cut)}
      <span style={{whiteSpace: 'nowrap'}}>
        {text.slice(cut)}
        <Icon name="arrow-right" size={size} className={className} />
      </span>
    </>
  );
}
