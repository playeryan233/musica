import { lazy, Suspense, useEffect } from 'react';
import { createBrowserRouter, Link, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { MusicTheme } from '../features/ambience/MusicTheme';
import { SiteHeader } from '../shared/SiteHeader';
import { destinationFor, destinations } from './destinations';

const MetronomePage = lazy(() => import('../pages/MetronomePage').then(m => ({ default: m.MetronomePage })));
const SongsPage = lazy(() => import('../pages/SongsPage').then(m => ({ default: m.SongsPage })));
const TravelPlacePage = lazy(() => import('../pages/TravelPlacePage').then(m => ({ default: m.TravelPlacePage })));
const PokerAdvancedPage = lazy(() => import('../pages/PokerAdvancedPage').then(m => ({ default: m.PokerAdvancedPage })));

function NotFound() {
  return (
    <main className="page page-centered orbit-dark">
      <h1>页面不存在</h1>
      <Link className="btn" to="/">返回地球</Link>
    </main>
  );
}

function Layout() {
  const { pathname } = useLocation();
  const city = destinationFor(pathname);
  const music = city?.id === 'vienna';
  useEffect(() => {
    document.title = city ? city.title + ' · Orbit' : 'Orbit · 个人空间';
    window.scrollTo(0, 0);
  }, [pathname, city]);

  const page = (
    <Suspense fallback={<main className="page page-centered orbit-dark" role="status">正在加载…</main>}>
      <Outlet />
    </Suspense>
  );
  if (music) return <MusicTheme>{page}</MusicTheme>;
  return <>{city && <SiteHeader />}{page}</>;
}

const router = createBrowserRouter(
  [{
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      ...destinations.map(({ path, page: Page }) => ({ path, element: <Page /> })),
      { path: '/songs/:songId?', element: <SongsPage /> },
      { path: '/metronome', element: <MetronomePage /> },
      { path: '/travel/:placeId', element: <TravelPlacePage /> },
      { path: '/poker/advanced', element: <PokerAdvancedPage /> },
      { path: '*', element: <NotFound /> },
    ],
  }],
  { basename: import.meta.env.BASE_URL.replace(/\/+$/, '') || undefined },
);

export function App() {
  return <RouterProvider router={router} />;
}
