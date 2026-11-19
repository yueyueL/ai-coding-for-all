export interface LandscapeCardPlacementInput {
  card: {left: number; right: number; top: number; height: number};
  summary: {top: number; bottom: number} | null;
  viewport: {width: number; height: number};
  contentHeight?: number;
  occlusionBottom?: number;
  currentShift?: number;
  margin?: number;
  cardGap?: number;
}

export interface LandscapeCardPlacement {
  above: boolean;
  shift: number;
  maxHeight: number;
}

/** Calculate placement from the card's unshifted geometry. On a resize the
 * measured rect still includes the old inline margin, so remove that shift
 * before deciding where the card belongs in the new viewport. */
export function calculateLandscapeCardPlacement({
  card,
  summary,
  viewport,
  contentHeight = card.height,
  occlusionBottom = 0,
  currentShift = 0,
  margin = 12,
  cardGap = 4,
}: LandscapeCardPlacementInput): LandscapeCardPlacement {
  const naturalLeft = card.left - currentShift;
  const naturalRight = card.right - currentShift;
  const minimumShift = margin - naturalLeft;
  const maximumShift = viewport.width - margin - naturalRight;
  // When the responsive CSS has constrained the card to the available width,
  // these bounds meet or overlap. Clamp zero to the valid interval so a stale
  // desktop shift cannot survive a narrow resize. Preserve sub-pixel geometry
  // so an exactly viewport-wide card stays inside both margins.
  const shift =
    minimumShift <= maximumShift
      ? Math.min(maximumShift, Math.max(minimumShift, 0))
      : minimumShift;

  const summaryTop = summary?.top ?? card.top;
  const summaryBottom = summary?.bottom ?? card.top;
  const safeTop = Math.max(margin, occlusionBottom + margin);
  const spaceBelow = Math.max(
    0,
    viewport.height - margin - summaryBottom - cardGap,
  );
  const spaceAbove = Math.max(0, summaryTop - cardGap - safeTop);
  // Downward is the default a reader expects, so flipping up has to EARN it.
  // Requiring a clear margin stops a card from jumping above the tile for a
  // few pixels of advantage — and, with occlusionBottom now measured from the
  // sticky filter bar, stops it flipping into space the bar paints over.
  const flipAdvantage = 96;
  const above =
    contentHeight > spaceBelow && spaceAbove > spaceBelow + flipAdvantage;
  return {
    above,
    shift,
    maxHeight: above ? spaceAbove : spaceBelow,
  };
}

export function landscapePanelOpen(
  isNarrow: boolean | null,
  filterActive: boolean,
  explicitOpen: boolean | undefined,
): boolean {
  return isNarrow === false || (explicitOpen ?? filterActive);
}

export function toggledLandscapePanelOpen(
  filterActive: boolean,
  explicitOpen: boolean | undefined,
): boolean {
  return !(explicitOpen ?? filterActive);
}
