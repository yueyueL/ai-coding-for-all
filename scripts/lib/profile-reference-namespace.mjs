import fs from 'node:fs';
import path from 'node:path';

/** Profile-platform vocabulary and catalogue row ids are different namespaces.
 * Mask only schema fields and declared vocabulary blocks. A works/covers id,
 * entry link, prose mention or unrelated code literal remains a reference.
 * Preserve newlines so diagnostics still point at the original source. */
export function maskProfileNamespace(root, file, source, target) {
  if (target.type !== 'row') return source;
  const schemaPath = path.join(root, 'src/lib/peopleFilter.ts');
  if (!fs.existsSync(schemaPath)) return source; // a minimal fixture has no such namespace
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const platform = schema.match(/export type PlatformKey\s*=([\s\S]*?);/)?.[1] ?? '';
  const avatar = schema.match(/export const AVATAR_SOURCES\s*=([\s\S]*?);/)?.[1] ?? '';
  const ids = new Set([...`${platform}\n${avatar}`.matchAll(/['"]([a-z0-9-]+)['"]/g)].map((match) => match[1]));
  if (!ids.has(target.id)) return source;
  const mask = (block) => ['"', "'", '`'].reduce((text, quote) => text.split(`${quote}${target.id}${quote}`).join(`${quote}__profile_platform__${quote}`), block);
  let result = source;
  if (file === 'data/people.json') {
    result = result.split('\n').map((line) => {
      const key = new RegExp(`^(\\s*)"${target.id}"(?=\\s*:\\s*"https?://)`);
      return line.replace(key, '$1"__profile_platform__"')
        .replace(new RegExp(`("(?:primaryPlatform|avatarSource)"\\s*:\\s*)"${target.id}"`, 'g'), '$1"__profile_platform__"');
    }).join('\n');
  }
  if (['scripts/validate-people.mjs', 'scripts/merge-people-candidates.mjs', 'src/lib/peopleFilter.ts', 'src/pages/people.tsx'].includes(file)) {
    result = result.replace(/(?:export )?const (?:LINK_KINDS|SOCIAL_AS_PRIMARY|AVATAR_SOURCES|PLATFORM_ORDER|QUICK_PLATFORMS)(?:\s*:[^=;]+)?\s*=[^;]+;/g, mask);
    if (file === 'src/lib/peopleFilter.ts') result = result.replace(/export type PlatformKey\s*=[^;]+;/g, mask);
  }
  if (file === 'scripts/hubmatch.py') result = result.replace(/^PATH_IDENTITY\s*=\s*\{[\s\S]*?^\}/m, mask);
  if (file === 'scripts/fetch-people-avatars.py') {
    result = result.split('\n').map((line) => /^\s*(?:\w+ = links\.get\(|add\(|if source == |return img,)/.test(line) ? mask(line) : line).join('\n');
  }
  if (file === 'data/people-avatars/RESEARCH.md') {
    result = result.split('\n').map((line) => /^\| `avatarSource` \| Closed set:/.test(line) ? mask(line) : line).join('\n');
  }
  return result;
}
