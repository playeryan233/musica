import { Music2, Spade, type LucideIcon } from 'lucide-react';
import { lazy, type ComponentType } from 'react';

export interface Destination {
  id: string;
  name: string;
  english: string;
  title: string;
  path: string;
  zone: string;
  lat: number;
  lon: number;
  accent: string;
  icon: LucideIcon;
  page: ComponentType;
}

// The directory, globe markers, switcher and page routes all use the same entry.
export const destinations: Destination[] = [
  {
    id: 'vienna',
    name: '维也纳',
    english: 'Vienna',
    title: 'Musica 音乐练习室',
    path: '/music',
    zone: 'Europe/Vienna',
    lat: 48.2082,
    lon: 16.3738,
    accent: '#77d3ff',
    icon: Music2,
    page: lazy(() => import('../pages/MusicPage').then(m => ({ default: m.MusicPage }))),
  },
  {
    id: 'vegas',
    name: '拉斯维加斯',
    english: 'Las Vegas',
    title: '德州扑克胜率计算器',
    path: '/poker',
    zone: 'America/Los_Angeles',
    lat: 36.1699,
    lon: -115.1398,
    accent: '#ffbd70',
    icon: Spade,
    page: lazy(() => import('../pages/PokerPage').then(m => ({ default: m.PokerPage }))),
  },
];

export function destinationFor(path: string) {
  const route = path.replace(/\/+$/, '').toLowerCase();
  if (/^\/(songs|metronome)(\/|$)/.test(route)) return destinations.find(city => city.id === 'vienna');
  if (/^\/poker(\/|$)/.test(route)) return destinations.find(city => city.id === 'vegas');
  return destinations.find(city => city.path === route);
}
