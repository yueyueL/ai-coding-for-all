import type {ReactNode} from 'react';
import clsx from 'clsx';
import {COST_LABELS} from '@site/src/data/catalogLabels';
import styles from './styles.module.css';

/**
 * The one way a cost word sits in running UI (round 2, convention 5).
 *
 * The whole-site review counted five treatments of the same fact: "Free" as a
 * green filled pill, a grey outlined pill, bold body text, 12px grey text and,
 * on the organization pages, a word with a small coloured dot
 * (SITE-REVIEW.md item 14). The organization pages' version won, because it
 * is the quietest one that still reads at a glance: the word in body ink,
 * exactly as recorded, after an 8px dot that sorts the cost into one of four
 * classes —
 *
 *   free         a green dot      Free
 *   conditional  a blue dot       Free tier, Freemium, Student offer
 *                                 (free with a condition: a limit, an
 *                                 upgrade, or who you are)
 *   paid         a grey dot       Paid
 *   unknown      a hollow ring    Cost unknown — never shown as free
 *
 * The dot is decoration (aria-hidden): the word always says the cost, so a
 * reader who cannot tell the colours apart, or a screen reader, loses
 * nothing (SC 1.4.1). The colours are the organization pages' own tokens
 * (--hub-explore-hue-1-ink green, -0-ink blue), so the two agree in both
 * themes. Landscape tiles keep their own compact marks (the map is dense and
 * pixel-pinned); everything else imports this.
 */

export type CostClass = 'free' | 'conditional' | 'paid' | 'unknown';

const CLASS_OF: Record<string, CostClass> = {
  free: 'free',
  'free-tier': 'conditional',
  freemium: 'conditional',
  student: 'conditional',
  paid: 'paid',
  unknown: 'unknown',
};

/** The class a recorded cost falls in; anything unrecognised is unknown. */
export function costClass(cost: string | null | undefined): CostClass {
  return (cost && CLASS_OF[cost]) || 'unknown';
}

export default function CostLabel({
  cost,
  children,
  className,
}: {
  /** The recorded cost key (free, free-tier, freemium, student, paid, unknown). */
  cost: string | null | undefined;
  /** The words, when a page has its own (they must still be the recorded cost). */
  children?: ReactNode;
  className?: string;
}): ReactNode {
  const key = cost ?? 'unknown';
  const words = children ?? COST_LABELS[key] ?? key;
  return (
    <span className={clsx(styles.label, className)} data-cost={key} data-cost-class={costClass(key)}>
      <span className={styles.dot} aria-hidden="true" />
      {words}
    </span>
  );
}
