/**
 * Bring a named row into view once the shelf has opened it.
 *
 * The shelf opens a #shelf-entry-<id> row on every change of address, but its
 * row element is `display: contents` — it has no box, so scrolling to it (the
 * browser's, Docusaurus's or the shelf's own scrollIntoView) does nothing, and
 * a reader who clicked a name above the shelf saw the address change and the
 * page stay put (measured: the row opened 2,600px below the viewport). The
 * row's <summary> does have a box. Wait for it — the shelf opens folded groups
 * in an effect after the navigation — then centre it, and once more a frame
 * later, because the rows above it are sized by an estimate until painted.
 */
export function revealRow(id: string): () => void {
  return () => {
    let frames = 0;
    const step = () => {
      const row = document.getElementById(`shelf-entry-${id}`);
      const summary = row?.querySelector('summary');
      if (row instanceof HTMLDetailsElement && row.open && summary && summary.getBoundingClientRect().height > 0) {
        summary.scrollIntoView({block: 'center'});
        requestAnimationFrame(() => {
          const box = summary.getBoundingClientRect();
          if (box.top < 0 || box.bottom > window.innerHeight) summary.scrollIntoView({block: 'center'});
        });
        return;
      }
      frames += 1;
      if (frames < 30) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
}
