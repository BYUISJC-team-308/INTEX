export const publicRoutes = {
  home: { label: 'Home', path: '/' },
  about: { label: 'About', path: '/about' },
  contact: { label: 'Contact', path: '/contact' },
};

/**
 * Resolve any incoming public pathname to its canonical route.
 * Legacy /our-work (and /our-work.html) paths redirect cleanly to /about
 * while preserving hash anchors (#education, #water-shelter, #jobs).
 */
export function resolvePublicPath(pathname = '/') {
  const cleaned = pathname.replace(/\.html$/, '') || '/';
  if (cleaned === '/our-work') {
    return { path: '/about', redirected: true };
  }
  const match = Object.values(publicRoutes).find((route) => route.path === cleaned);
  return { path: match ? match.path : '/', redirected: false };
}
