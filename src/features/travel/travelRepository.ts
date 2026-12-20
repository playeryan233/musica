import { resolveAssetUrl } from '../songs/songRepository';
import type { TravelAttraction, TravelFood, TravelManifest, TravelPlace, TravelPractical, TravelSource } from './types';

const SCHEMA_VERSIONS = new Set([1, 2]);
const BUDGETS = new Set(['low', 'medium', 'high']);
const CONFIDENCE = new Set(['high', 'medium', 'low']);

function isStringArray(value: unknown, minimum = 0): value is string[] {
  return Array.isArray(value) && value.length >= minimum && value.every((item) => typeof item === 'string');
}

function isTravelSource(value: unknown): value is TravelSource {
  if (typeof value !== 'object' || value === null) return false;
  const source = value as Record<string, unknown>;
  return typeof source.name === 'string' &&
    (source.url === undefined || typeof source.url === 'string') &&
    (source.checkedAt === undefined || typeof source.checkedAt === 'string');
}

function isTravelAttraction(value: unknown): value is TravelAttraction {
  if (typeof value !== 'object' || value === null) return false;
  const attraction = value as Record<string, unknown>;
  return typeof attraction.name === 'string' &&
    (attraction.alias === undefined || typeof attraction.alias === 'string') &&
    typeof attraction.category === 'string' &&
    typeof attraction.reason === 'string' &&
    (attraction.durationMinutes === undefined || (typeof attraction.durationMinutes === 'number' && Number.isFinite(attraction.durationMinutes) && attraction.durationMinutes > 0)) &&
    (attraction.seasonNote === undefined || typeof attraction.seasonNote === 'string') &&
    Array.isArray(attraction.sources) && attraction.sources.length > 0 && attraction.sources.every(isTravelSource);
}

function isTravelFood(value: unknown): value is TravelFood {
  if (typeof value !== 'object' || value === null) return false;
  const food = value as Record<string, unknown>;
  return typeof food.name === 'string' &&
    (food.localName === undefined || typeof food.localName === 'string') &&
    (food.taste === undefined || typeof food.taste === 'string') &&
    (food.representativeFor === undefined || typeof food.representativeFor === 'string') &&
    (food.area === undefined || typeof food.area === 'string') &&
    (food.note === undefined || typeof food.note === 'string') &&
    Array.isArray(food.sources) && food.sources.length > 0 && food.sources.every(isTravelSource);
}

function isTravelPractical(value: unknown): value is TravelPractical {
  if (typeof value !== 'object' || value === null) return false;
  const practical = value as Record<string, unknown>;
  return (practical.transport === undefined || typeof practical.transport === 'string') &&
    (practical.bestSeason === undefined || typeof practical.bestSeason === 'string') &&
    (practical.culturalNotes === undefined || typeof practical.culturalNotes === 'string') &&
    (practical.dataLimitations === undefined || typeof practical.dataLimitations === 'string') &&
    (practical.confidence === undefined || (typeof practical.confidence === 'string' && CONFIDENCE.has(practical.confidence)));
}

function isTravelPlace(value: unknown): value is TravelPlace {
  if (typeof value !== 'object' || value === null) return false;
  const place = value as Record<string, unknown>;
  return (
    typeof place.id === 'string' &&
    typeof place.name === 'string' &&
    typeof place.english === 'string' &&
    typeof place.country === 'string' &&
    typeof place.region === 'string' &&
    (place.province === undefined || typeof place.province === 'string') &&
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
    (place.selectionReason === undefined || typeof place.selectionReason === 'string') &&
    (place.heatEvidence === undefined || isStringArray(place.heatEvidence)) &&
    (place.statisticsYear === undefined || (typeof place.statisticsYear === 'number' && Number.isInteger(place.statisticsYear))) &&
    (place.sourceLinks === undefined || (Array.isArray(place.sourceLinks) && place.sourceLinks.length > 0 && place.sourceLinks.every(isTravelSource))) &&
    (place.checkedAt === undefined || typeof place.checkedAt === 'string') &&
    (place.attractions === undefined || (Array.isArray(place.attractions) && place.attractions.length > 0 && place.attractions.every(isTravelAttraction))) &&
    (place.foods === undefined || (Array.isArray(place.foods) && place.foods.length > 0 && place.foods.every(isTravelFood))) &&
    (place.practical === undefined || isTravelPractical(place.practical)) &&
    typeof place.published === 'boolean'
  );
}

export class TravelRepository {
  static async fetchManifest(signal?: AbortSignal): Promise<TravelManifest> {
    const path = resolveAssetUrl('travel/index.json');
    const separator = path.includes('?') ? '&' : '?';
    const response = await fetch(`${path}${separator}v=${Date.now()}`, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`旅游地点清单加载失败（HTTP ${response.status}）`);
    return TravelRepository.parseManifest(await response.json());
  }

  static parseManifest(json: unknown): TravelManifest {
    if (typeof json !== 'object' || json === null) throw new Error('旅游地点清单格式错误');
    const manifest = json as Record<string, unknown>;
    if (typeof manifest.schemaVersion !== 'number' || !SCHEMA_VERSIONS.has(manifest.schemaVersion) || !Array.isArray(manifest.places)) {
      throw new Error('旅游地点清单版本不受支持');
    }
    if (!manifest.places.every(isTravelPlace)) throw new Error('旅游地点清单包含无效条目');
    const places = manifest.places as TravelPlace[];
    const ids = new Set(places.map((place) => place.id));
    if (ids.size !== places.length) throw new Error('旅游地点清单包含重复 ID');
    if (manifest.catalogId !== undefined && typeof manifest.catalogId !== 'string') throw new Error('旅游地点清单 catalogId 无效');
    if (manifest.generatedAt !== undefined && typeof manifest.generatedAt !== 'string') throw new Error('旅游地点清单 generatedAt 无效');
    if (manifest.sourceDocument !== undefined && !isTravelSource(manifest.sourceDocument)) throw new Error('旅游地点清单 sourceDocument 无效');
    return {
      schemaVersion: manifest.schemaVersion as TravelManifest['schemaVersion'],
      catalogId: typeof manifest.catalogId === 'string' ? manifest.catalogId : undefined,
      generatedAt: typeof manifest.generatedAt === 'string' ? manifest.generatedAt : undefined,
      sourceDocument: isTravelSource(manifest.sourceDocument) ? manifest.sourceDocument : undefined,
      places,
    };
  }

  static publishedPlaces(manifest: TravelManifest): TravelPlace[] {
    return manifest.places.filter((place) => place.published);
  }

  static findById(manifest: TravelManifest, id: string): TravelPlace | null {
    return manifest.places.find((place) => place.id === id) ?? null;
  }
}
