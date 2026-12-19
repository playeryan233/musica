export interface TravelPlace {
  id: string;
  name: string;
  english: string;
  country: string;
  region: string;
  lat: number;
  lon: number;
  timezone: string;
  accent: string;
  summary: string;
  tags: string[];
  bestSeason: string;
  recommendedDays: [number, number];
  budget: 'low' | 'medium' | 'high';
  highlights: string[];
  source: string;
  updatedAt: string;
  published: boolean;
}

export interface TravelManifest {
  schemaVersion: 1;
  places: TravelPlace[];
}
