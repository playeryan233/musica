import { describe, expect, it } from 'vitest';
import { destinations, destinationFor } from '../../src/app/destinations';
import { initialView, project, subsolarPoint } from '../../src/features/globe/geometry';
import { clockTime } from '../../src/shared/time';

describe('Orbit', () => {
  it('projects both destinations in front of the default camera, hiding antipodes', () => {
    const [vienna, vegas] = destinations;
    expect(project(vienna, initialView).x).toBeGreaterThan(0);
    expect(project(vegas, initialView).x).toBeLessThan(0);
    for (const city of [vienna, vegas]) {
      expect(project(city, initialView).z).toBeGreaterThan(0);
      expect(project(city, city).z).toBeCloseTo(1);
      expect(project(city, { lon: city.lon + 180, lat: -city.lat }).z).toBeCloseTo(-1);
    }
  });

  it('moves the subsolar point west with UTC and accounts for the seasons', () => {
    const summer = subsolarPoint(new Date('2026-06-21T12:00:00Z'));
    const winter = subsolarPoint(new Date('2026-12-21T12:00:00Z'));
    const evening = subsolarPoint(new Date('2026-06-21T18:00:00Z'));
    expect(summer.lat).toBeCloseTo(23.45, 0);
    expect(winter.lat).toBeCloseTo(-23.45, 0);
    expect(Math.abs(summer.lon)).toBeLessThan(1);
    expect(evening.lon - summer.lon).toBeCloseTo(-90, 1);
  });

  it('uses each city’s daylight saving rules, including between the two changeovers', () => {
    const [vienna, vegas] = destinations;
    const time = new Date('2026-03-18T12:00:00Z');
    expect(clockTime(time, vienna.zone)).toBe('13:00');
    expect(clockTime(time, vegas.zone)).toBe('05:00');
    expect(destinationFor('/songs/practice-002')).toBe(vienna);
    expect(destinationFor('/metronome')).toBe(vienna);
    expect(destinationFor('/poker/')).toBe(vegas);
    expect(destinationFor('/')).toBeUndefined();
  });
});
