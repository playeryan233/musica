import { Link } from 'react-router-dom';

export function BrandLogo() {
  return (
    <Link className="site-brand" to="/" aria-label="Orbit · 返回地球">
      <img width="42" height="42" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" />
      Orbit
    </Link>
  );
}
