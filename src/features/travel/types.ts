export interface TravelSource {
  name: string;
  url?: string;
  checkedAt?: string;
}

export interface TravelAttraction {
  name: string;
  alias?: string;
  category: string;
  reason: string;
  durationMinutes?: number;
  seasonNote?: string;
  sources: TravelSource[];
}

export interface TravelFood {
  name: string;
  localName?: string;
  taste?: string;
  representativeFor?: string;
  area?: string;
  note?: string;
  sources: TravelSource[];
}

export interface TravelPractical {
  transport?: string;
  bestSeason?: string;
  culturalNotes?: string;
  dataLimitations?: string;
  confidence?: 'high' | 'medium' | 'low';
}

export interface TravelPlace {
  id: string;
  name: string;
  english: string;
  country: string;
  region: string;
  province?: string;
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
  selectionReason?: string;
  heatEvidence?: string[];
  statisticsYear?: number;
  sourceLinks?: TravelSource[];
  checkedAt?: string;
  attractions?: TravelAttraction[];
  foods?: TravelFood[];
  practical?: TravelPractical;
  published: boolean;
}

export interface TravelManifest {
  schemaVersion: 1 | 2;
  catalogId?: string;
  generatedAt?: string;
  sourceDocument?: TravelSource;
  places: TravelPlace[];
}
