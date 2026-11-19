/**
 * An entry's name, with each non-Latin run marked in its own language.
 *
 * The page declares `<html lang="en">`, so without this a screen reader
 * pronounces "マナビDX" and "부스트코스" with English phonetics — noise, not a
 * mangled word.
 *
 * Why runs rather than the whole string: half these names are mostly English.
 * "ModelScope 教程 (ModelScope Classroom)" is 6% non-Latin. Marking the whole
 * name told the reader to announce eleven English words in Mandarin, which is
 * the same failure from the other side. Only the run that is actually in the
 * other script carries the attribute.
 *
 * A name with no determinable language renders as plain text with no
 * attribute, exactly as it did before any of this existed.
 *
 * `id` is the landscape row id, when the name is a row's: it looks up the
 * language the row records for its name, if any.
 */
import React from 'react';
import nameLanguages from '@generated/materials-index/default/name-languages.json';
import {nameSegments} from '@site/src/lib/nameLanguage';

export default function EntryName({
  name,
  homepage,
  id,
  contentLanguage,
}: {
  name: string;
  homepage?: string;
  id?: string;
  /** The entry's recorded content language, when the caller has one. */
  contentLanguage?: string;
}): React.ReactNode {
  // The row's own recorded name language, where an editor recorded one
  // (`nameLanguage` in data/landscape-source), found by the row id every
  // caller already passes (plugins/materials-index.js, name-languages.json).
  const recorded =
    id && Object.prototype.hasOwnProperty.call(nameLanguages, id) ? nameLanguages[id] : undefined;
  const segments = nameSegments(name, homepage, recorded, contentLanguage);
  if (segments.length === 1 && !segments[0]!.lang) {
    return <>{name}</>;
  }
  return (
    <>
      {segments.map((segment, index) =>
        segment.lang ? (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index} lang={segment.lang}>
            {segment.text}
          </span>
        ) : (
          // eslint-disable-next-line react/no-array-index-key
          <React.Fragment key={index}>{segment.text}</React.Fragment>
        ),
      )}
    </>
  );
}
