export const palettes = {
  dawn: { label: '晨光', sky: '#202037', glow: '#9379bb', accent: '#e3ceff', glint: '#ffbcbc' },
  day: { label: '晴昼', sky: '#0a2033', glow: '#207ca7', accent: '#75e3ff', glint: '#81f2da' },
  dusk: { label: '暮色', sky: '#1a1531', glow: '#7350ab', accent: '#c4b1ff', glint: '#f3aadc' },
  night: { label: '月夜', sky: '#060b19', glow: '#3253a6', accent: '#84ccff', glint: '#a8a1ff' },
};

export type Phase = keyof typeof palettes;
export type ThemeMode = 'auto' | Phase;

// Local wall time (including DST), with a quiet plateau around midnight.
const stops: [number, Phase][] = [
  [0, 'night'], [4, 'night'], [6.5, 'dawn'], [10, 'day'],
  [15, 'day'], [18.5, 'dusk'], [22, 'night'], [24, 'night'],
];

function mix(a: string, b: string, weight: number) {
  return '#' + [1, 3, 5].map(i => {
    const left = parseInt(a.slice(i, i + 2), 16);
    const right = parseInt(b.slice(i, i + 2), 16);
    return Math.round(left + (right - left) * weight).toString(16).padStart(2, '0');
  }).join('');
}

export function paletteAt(date: Date, mode: ThemeMode) {
  if (mode !== 'auto') return { phase: mode, ...palettes[mode] };
  const hour = date.getHours() + date.getMinutes() / 60;
  const index = stops.findIndex(([at]) => at > hour);
  const [start, from] = stops[index - 1];
  const [end, to] = stops[index];
  const fraction = (hour - start) / (end - start);
  const weight = fraction * fraction * (3 - 2 * fraction);
  const phase = weight < .5 ? from : to;
  const blend = (key: 'sky' | 'glow' | 'accent' | 'glint') =>
    mix(palettes[from][key], palettes[to][key], weight);
  return {
    phase, label: palettes[phase].label,
    sky: blend('sky'), glow: blend('glow'), accent: blend('accent'), glint: blend('glint'),
  };
}
