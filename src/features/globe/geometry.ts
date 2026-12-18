export interface Point { lat: number; lon: number }
export const DEG = Math.PI / 180;
export const initialView: Point = { lon: -47, lat: 28 };

export function wrapLongitude(degrees: number) {
  return ((degrees + 180) % 360 + 360) % 360 - 180;
}

/** Rotate the unit sphere into the camera's frame. Positive Z faces the observer. */
export function project(point: Point, view: Point) {
  const lon = (point.lon - view.lon) * DEG;
  const lat = point.lat * DEG;
  const tilt = view.lat * DEG;
  const z = Math.cos(lat) * Math.cos(lon);
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: Math.sin(lat) * Math.cos(tilt) - z * Math.sin(tilt),
    z: Math.sin(lat) * Math.sin(tilt) + z * Math.cos(tilt),
  };
}

/** Approximate solar declination and equation of time from the UTC fractional year. */
export function subsolarPoint(date: Date): Point {
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const length = Date.UTC(year + 1, 0, 1) - start;
  const t = 2 * Math.PI * (date.getTime() - start - 43200000) / length;
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const correction = 229.18 * (0.000075 + 0.001868 * Math.cos(t) - 0.032077 * Math.sin(t)
    - 0.014615 * Math.cos(2 * t) - 0.040849 * Math.sin(2 * t));
  const declination = 0.006918 - 0.399912 * Math.cos(t) + 0.070257 * Math.sin(t)
    - 0.006758 * Math.cos(2 * t) + 0.000907 * Math.sin(2 * t)
    - 0.002697 * Math.cos(3 * t) + 0.00148 * Math.sin(3 * t);
  return { lat: declination / DEG, lon: wrapLongitude(180 - (minutes + correction) / 4) };
}
