// Eight categorical colors, checked for color-vision separation between
// neighbours in this order against the site's background. Keep the order.
export const AREA_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const OTHER_COLOR = '#a89c88';
export const UNKNOWN_COLOR = '#d5cab6';
export const SIDE_COLORS = ['#257de0', '#ec4647'];
// The four grandparent lines; every pair of these is told apart, not just neighbours.
export const LINE_COLORS = ['#257de0', '#00b894', '#ec4647', '#f2a600'];
export const SEVERAL_COLOR = '#6b6152';

const DARK_TEXT = '#1c1810';
const LIGHT_TEXT = '#ffffff';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function textColorOn(fill) {
  return contrast(fill, DARK_TEXT) >= contrast(fill, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
}
