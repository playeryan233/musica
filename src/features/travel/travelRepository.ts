import { resolveAssetUrl } from '../songs/songRepository';
import type { TravelManifest, TravelPlace } from './types';

const SCHEMA_VERSION = 1;
const BUDGETS = new Set(['low', 'medium', 'high']);

function isTravelPlace(value: unknown): value is TravelPlace {
  if (typeof value !== 'object' || value === null) return false;
  const place = value as Record<string, unknown>;
  return (
    typeof place.id === 'string' &&
    typeof place.name === 'string' &&
    typeof place.english === 'string' &&
    typeof place.country === 'string' &&
    typeof place.region === 'string' &&
    typeof place.lat === 'number' && Number.isFinite(place.lat) && place.lat >= -90 && place.lat <= 90 &&
    typeof place.lon === 'number' && Number.isFinite(place.lon) && place.lon >= -180 && place.lon <= 180 &&
    typeof place.timezone === 'string' &&
    typeof place.accent === 'string' &&
    typeof place.summary === 'string' &&
    Array.isArray(place.tags) && place.tags.every((tag) => typeof tag === 'string') &&
    typeof place.bestSeason === 'string' &&
    Array.isArray(place.recommendedDays) && place.recommendedDays.length === 2 &&
    place.recommendedDays.every((days) => typeof days === 'number' && Number.isFinite(days)) &&
    typeof place.budget === 'string' && BUDGETS.has(place.budget) &&
    Array.isArray(place.highlights) && place.highlights.length > 0 &&
    place.highlights.every((item) => typeof item === 'string') &&
    typeof place.source === 'string' &&
    typeof place.updatedAt === 'string' &&
    typeof place.published === 'boolean'
  );
}

export class TravelRepository {
  static async fetchManifest(signal?: AbortSignal): Promise<TravelManifest> {
    const response = await fetch(resolveAssetUrl('travel/index.json'), { signal });
    if (!response.ok) throw new Error(`旅游地点清单加载失败（HTTP ${response.status}）`);
    return TravelRepository.parseManifest(await response.json());
  }

  static parseManifest(json: unknown): TravelManifest {
    if (typeof json !== 'object' || json === null) throw new Error('旅游地点清单格式错误');
    const manifest = json as Record<string, unknown>;
    if (manifest.schemaVersion !== SCHEMA_VERSION || !Array.isArray(manifest.places)) {
      throw new Error('旅游地点清单版本不受支持');
    }
    if (!manifest.places.every(isTravelPlace)) throw new Error('旅游地点清单包含无效条目');
    const places = manifest.places as TravelPlace[];
    const ids = new Set(places.map((place) => place.id));
    if (ids.size !== places.length) throw new Error('旅游地点清单包含重复 ID');
    return { schemaVersion: SCHEMA_VERSION, places };
  }

  static publishedPlaces(manifest: TravelManifest): TravelPlace[] {
    return manifest.places.filter((place) => place.published);
  }

  static findById(manifest: TravelManifest, id: string): TravelPlace | null {
    return manifest.places.find((place) => place.id === id) ?? null;
  }
}
