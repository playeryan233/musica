import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
  afterEach(() => vi.restoreAllMocks());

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

  it('accepts the committed v2 catalog and its document-derived details', () => {
    const catalog = JSON.parse(readFileSync(resolve(process.cwd(), 'public/travel/index.json'), 'utf8')) as unknown;
    const manifest = TravelRepository.parseManifest(catalog);
    const beijing = TravelRepository.findById(manifest, 'beijing');
    expect(manifest.schemaVersion).toBe(2);
    expect(manifest.sourceDocument?.name).toContain('旅游地点输出协议');
    expect(beijing?.attractions).toHaveLength(3);
    expect(beijing?.foods).toHaveLength(3);
  });

  it('bypasses browser caches so a replaced catalog can be read', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ schemaVersion: 1, places: [place('fresh', 30, 110)] }),
    } as Response);
    await TravelRepository.fetchManifest();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/travel\/index\.json\?v=\d+/), expect.objectContaining({ cache: 'no-store' }));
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
