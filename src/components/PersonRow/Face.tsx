/**
 * A person's face: their reviewed local avatar, or — when there is none, or
 * it fails to decode — their own monogram on a tint of their own hue
 * (personMarkForRender). The monogram is in the person's own script: a
 * Chinese, Japanese or Korean name gives its family character, any other
 * name its first and last initials (personInitials). Decorative: the name
 * beside it is the accessible text.
 */
import {useState} from 'react';
import {personMarkForRender, type Person} from '@site/src/lib/peopleFilter';
import styles from './styles.module.css';

export default function PersonFace({
  person,
  base,
  size,
  eager = false,
}: {
  person: Pick<Person, 'id' | 'name' | 'avatar'>;
  /** The site's base URL without its trailing slash. */
  base: string;
  size: number;
  /** Load at once (a face on the first screen); lazy otherwise. */
  eager?: boolean;
}): React.ReactElement {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const mark = personMarkForRender(person, failedSrc);
  if (mark.kind === 'image') {
    return (
      <img
        className={styles.face}
        data-face-state="image"
        src={`${base}${mark.src}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        style={{['--face-size' as string]: `${size}px`}}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        // A face on the first screen loads at the browser's own priority; any
        // other face is never queued ahead of the page's scripts.
        fetchPriority={eager ? 'auto' : 'low'}
        onError={() => setFailedSrc(mark.src)}
      />
    );
  }
  return (
    <span
      className={styles.monogram}
      data-face-state="monogram"
      aria-hidden="true"
      data-face-small={size < 40 ? '' : undefined}
      style={{
        ['--face-size' as string]: `${size}px`,
        ['--face-bg' as string]: `hsl(${mark.hue} 70% 50% / 0.20)`,
      }}>
      {/* Initials only where they can be read at the site's 12px floor. */}
      {size >= 32 ? mark.initials : null}
    </span>
  );
}
