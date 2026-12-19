import type { TravelPlace } from './types';

const DEG = Math.PI / 180;

/** Great-circle distance in degrees, used to keep the random pins apart. */
export function distanceDegrees(a: TravelPlace, b: TravelPlace): number {
  const lat1 = a.lat * DEG;
  const lat2 = b.lat * DEG;
  const dLat = (b.lat - a.lat) * DEG;
  const dLon = (b.lon - a.lon) * DEG;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return Math.acos(Math.min(1, Math.max(-1, 1 - 2 * h))) / DEG;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/** Selects a stable-looking random subset while keeping locations spread out. */
export function sampleSpacedPlaces(
  places: TravelPlace[],
  count: number,
  random: () => number = Math.random,
  minimumDistance = 18,
): TravelPlace[] {
  if (count <= 0 || places.length <= count) return [...places];
  const shuffled = shuffle(places, random);
  const chosen: TravelPlace[] = [];
  for (const place of shuffled) {
    if (chosen.every((selected) => distanceDegrees(place, selected) >= minimumDistance)) {
      chosen.push(place);
      if (chosen.length === count) return chosen;
    }
  }

  // Small datasets can run out of sufficiently distant points. Fill the rest
  // without duplicating a place, while keeping the spacing rule for the first picks.
  for (const place of shuffled) {
    if (!chosen.some((selected) => selected.id === place.id)) chosen.push(place);
    if (chosen.length === count) break;
  }
  return chosen;
}
