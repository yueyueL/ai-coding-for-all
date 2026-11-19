/**
 * The navbar height the page's styles use, in px: custom.css's default until
 * src/theme/Layout writes a different measured height on <html> (larger
 * text, a wrapped bar). Reads px and rem; NaN for anything else.
 */
export function navbarHeight(): number {
  const root = getComputedStyle(document.documentElement);
  const value = root.getPropertyValue('--ifm-navbar-height').trim();
  if (value.endsWith('rem')) return parseFloat(value) * parseFloat(root.fontSize);
  return value.endsWith('px') ? parseFloat(value) : NaN;
}
