import {readAllowedQueryValue} from '../data/navigatorUrlState.ts';

/** A recorded language can have no verified resources yet. Keep that gap
 * distinct from an unknown URL value, without guessing a script or region. */
export function readLanguageNavigatorLanguage(
  search: string,
  availableCodes: readonly string[],
  knownCodes: readonly string[],
): string {
  const allowed = [...new Set([...availableCodes, ...knownCodes])]
    .filter((code) => !/^en(?:-|$)/i.test(code));
  return readAllowedQueryValue(search, 'language', allowed) ?? 'any';
}

/** Fold only a long list of exact language names, preserving its wording.
 * Translation, access and completeness caveats must remain visible. */
export function isLongLanguageList(note: string, knownNames: ReadonlySet<string>): boolean {
  return note.length > 180 && note.split(/[,;]/)
    .every((part) => knownNames.has(part.trim().toLowerCase()));
}
