import { describe, expect, it } from 'vitest';
import { TravelRepository } from '../../src/features/travel/travelRepository';
import { distanceDegrees, sampleSpacedPlaces } from '../../src/features/travel/travelSampling';
import type { TravelPlace } from '../../src/features/travel/types';

const place = (id: string, lat: number, lon: number): TravelPlace => ({
  id,
  name: id,
  english: id,
  country: '中国',
  region: '测试',
  lat,
  lon,
  timezone: 'Asia/Shanghai',
  accent: '#fff',
  summary: '测试地点',
  tags: ['测试'],
  bestSeason: '全年',
  recommendedDays: [2, 4],
  budget: 'medium',
  highlights: ['测试亮点'],
  source: '测试来源',
  updatedAt: '2024',
  published: true,
});

describe('TravelRepository', () => {
  it('accepts a valid travel manifest and filters drafts', () => {
    const manifest = TravelRepository.parseManifest({
      schemaVersion: 1,
      places: [place('published', 30, 110), { ...place('draft', 40, 120), published: false }],
    });
    expect(TravelRepository.publishedPlaces(manifest).map((item) => item.id)).toEqual(['published']);
  });

  it('rejects invalid coordinates and duplicate IDs', () => {
    expect(() => TravelRepository.parseManifest({
      schemaVersion: 1,
      places: [{ ...place('bad', 95, 110) }],
    })).toThrow();
    expect(() => TravelRepository.parseManifest({
      schemaVersion: 1,
      places: [place('same', 30, 110), place('same', 40, 120)],
    })).toThrow();
  });
});

describe('travel place sampling', () => {
  it('keeps random pins apart and returns a stable count', () => {
    const places = [
      place('a', 0, 0),
      place('b', 0, 60),
      place('c', 0, 120),
      place('d', 0, 180),
    ];
    const selected = sampleSpacedPlaces(places, 3, () => 0.42, 30);
    expect(selected).toHaveLength(3);
    expect(new Set(selected.map((item) => item.id)).size).toBe(3);
    for (let i = 0; i < selected.length; i++) {
      for (let j = i + 1; j < selected.length; j++) {
        expect(distanceDegrees(selected[i], selected[j])).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('returns all places when the catalog is smaller than the requested count', () => {
    const places = [place('a', 0, 0), place('b', 0, 1)];
    expect(sampleSpacedPlaces(places, 4).map((item) => item.id)).toEqual(['a', 'b']);
  });
});
