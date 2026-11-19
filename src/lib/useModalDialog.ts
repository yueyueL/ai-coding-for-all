import {useEffect, type RefObject} from 'react';

/**
 * The keyboard and focus contract every modal on this site owes a reader.
 *
 * WHY IT IS SHARED. /landscape has had this since its compare dialog shipped:
 * focus moves in, Escape closes, Tab cycles inside, the page behind stops
 * scrolling, and focus returns to whatever opened it. When the same comparison
 * arrived on the shelf pages it shipped with none of that — focus stayed on the
 * trigger behind the modal, Escape did nothing, and eight Tab presses walked
 * out of the dialog into the page it was covering. Copying forty lines would
 * have produced a second implementation free to drift; this is the one both
 * use.
 *
 * WHAT IT DOES NOT DO: render anything, or manage `open`. The caller owns the
 * state and the markup, including `role="dialog"` and `aria-modal`.
 */
export function useModalDialog(
  open: boolean,
  dialogRef: RefObject<HTMLElement | null>,
  onClose: () => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const SELECTOR =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

    // Whatever had focus before is what gets it back on close — normally the
    // button that opened this, but not always, so it is read rather than assumed.
    const previous = document.activeElement;
    // Where focus lands: the dialog's own choice (data-dialog-focus) when it
    // makes one, else its first control. /landscape's comparison names its
    // Close button: since its column headers link to each guide, the first
    // control would otherwise be a link into another page.
    (
      dialog.querySelector<HTMLElement>('[data-dialog-focus]') ??
      dialog.querySelector<HTMLElement>(SELECTOR)
    )?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const targets = [...dialog.querySelectorAll<HTMLElement>(SELECTOR)].filter(
        (element) => !element.hasAttribute('disabled'),
      );
      if (targets.length === 0) return;
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    // The page behind a modal must not scroll under it on a trackpad.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open, dialogRef, onClose]);
}
