import {useEffect} from 'react';

/**
 * How an open detail card is dismissed, for the three maps that open one.
 *
 * Before this existed the three did not agree, and the differences were not
 * design decisions — they were three people solving the same problem on
 * different days. Measured in a build on 2026-09-18:
 *
 *   /landscape  Escape ✓  outside pointer ✓  focus-out ✗
 *   /learning   Escape ✓  outside pointer ✗  focus-out ✓
 *   /people     Escape ✓  outside pointer ✗  focus-out ✓
 *
 * A reader who learns on one map that clicking the page dismisses a card finds
 * it does not on the next, which is precisely the thing three maps in one
 * product should not do. This is the union, and every clause below is here
 * because leaving it out broke something:
 *
 *   ESCAPE CLOSES AND GIVES FOCUS BACK to the summary that opened the card.
 *   Without the second half a keyboard reader is dropped at the top of the
 *   document and has to find their place again.
 *
 *   POINTERDOWN, NOT CLICK. The card closes before the click lands on whatever
 *   is underneath it. On click, the reader's press would arrive at the element
 *   the card was covering.
 *
 *   A PRESS INSIDE THE CARD IS NOT A DISMISSAL. The card holds links, and a
 *   card that closed on pointerdown would tear the link out from under the
 *   press before it could navigate.
 *
 *   PRESSING ANOTHER TILE IS A HANDOVER, NOT A DISMISSAL. Closing here would
 *   collapse this card's row before the click lands, and the tile the reader
 *   aimed at slides out from under the cursor — the press opens nothing. The
 *   summary's own handler swaps the open id instead, so the layout moves once.
 *
 *   FOCUS LEAVING THE CARD CLOSES IT, with the same handover exception. This
 *   is what makes Tab out of a card behave like a dismissal rather than
 *   leaving an orphaned overlay behind the reader.
 *
 *   OPTIONALLY, THE HANDOVER IS FOR A PRESS ONLY (`handoverByPointerOnly`,
 *   /landscape since 2026-09-27). Tab from a card to the next tile is not a
 *   handover: nothing is being opened, and the card left behind floated over
 *   the tiles focus moved to (judged on /landscape: Zencoder, Zoo Code and
 *   CodeBuddy hidden under the Kilo Code card at 390, WCAG 2.4.11), and
 *   Escape then sent focus back to the tile that opened it. With the option a
 *   keyboard move to another tile closes the card; a press on one still hands
 *   over.
 */
export function useCardDismissal({
  openId,
  close,
  detailsFor,
  anyTileSummary,
  handoverByPointerOnly = false,
}: {
  /** The id of the open card, or null when none is open. */
  openId: string | null;
  /** Close the card. */
  close: () => void;
  /** A CSS selector matching the open card's own <details>. */
  detailsFor: (id: string) => string;
  /** A selector matching ANY tile's summary on this map, for handover. */
  anyTileSummary: string;
  /** Focus reaching another tile by keyboard closes the card. */
  handoverByPointerOnly?: boolean;
}): void {
  useEffect(() => {
    if (openId === null) return undefined;

    const openDetails = () => document.querySelector(detailsFor(openId));
    // Whether the last input was a press (set on pointerdown, which comes
    // before the focus change a press causes) or a key.
    let pressing = false;
    const isHandover = (node: Node | null) =>
      node instanceof Element &&
      node.closest(anyTileSummary) !== null &&
      (!handoverByPointerOnly || pressing);
    // A control that acts on the selection (a compare tray, marked
    // data-card-keep) is not outside the reader's task: closing the card on
    // its pointerdown gave the drawer's room back and moved the tray, so the
    // click landed elsewhere and "Compare side by side" did nothing on its
    // first press while a card was open (final review, 2026-11-12).
    const keeps = (node: Node | null) => node instanceof Element && node.closest('[data-card-keep]') !== null;

    const onKey = (event: KeyboardEvent) => {
      if (document.documentElement.hasAttribute('data-map-sheet-open')) return;
      pressing = false;
      if (event.key !== 'Escape') return;
      const summary = openDetails()?.querySelector(':scope > summary');
      close();
      // After the close has rendered, or focus lands on an element that is
      // about to be re-laid-out.
      window.requestAnimationFrame(() => (summary as HTMLElement | null)?.focus());
    };

    const onOutside = (event: PointerEvent) => {
      if (document.documentElement.hasAttribute('data-map-sheet-open')) return;
      pressing = true;
      const target = event.target as Node | null;
      const details = openDetails();
      if (!details || !target) return;
      if (details.contains(target) || isHandover(target) || keeps(target)) return;
      close();
    };

    const onFocusOut = (event: FocusEvent) => {
      if (document.documentElement.hasAttribute('data-map-sheet-open')) return;
      const next = event.relatedTarget as Node | null;
      const details = openDetails();
      // No relatedTarget means focus left the document entirely — switching
      // windows is not a dismissal.
      if (!details || !next) return;
      if (details.contains(next) || isHandover(next) || keeps(next)) return;
      close();
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onOutside);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, [openId, close, detailsFor, anyTileSummary, handoverByPointerOnly]);
}
