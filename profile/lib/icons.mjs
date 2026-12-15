import * as si from 'simple-icons';

// Line icons (24x24 grid, stroked) for logos simple-icons does not ship.
const LINE = {
  azure: 'M3.5 19.5 10 4.5h4l6.5 15M7.5 15.5h9',
  playwright: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM10 8.5v7l6-3.5Z',
  linkedin: 'M4 4h16v16H4ZM8 10.5V17M8 7.5v.01M12 17v-6.5M12 13.5a3 3 0 0 1 6 0V17',
};

const byKey = Object.fromEntries(Object.keys(si).filter((k) => k.startsWith('si')).map((k) => [k.slice(2).toLowerCase(), si[k]]));

/** SVG markup for a logo of `size` px at (x, y). Simple Icons are filled, fallbacks are line art. */
export function icon(name, x, y, size, cls = 'ac') {
  const s = size / 24;
  const t = `transform="translate(${x} ${y}) scale(${+s.toFixed(3)})"`;
  const hit = byKey[name.toLowerCase()];
  if (hit) return `<path ${t} class="${cls}" d="${hit.path}"/>`;
  if (LINE[name]) return `<path ${t} class="ln" d="${LINE[name]}"/>`;
  throw new Error(`No icon for "${name}"`);
}
export const iconSource = (name) => (byKey[name.toLowerCase()] ? 'simple-icons' : LINE[name] ? 'line' : 'missing');
