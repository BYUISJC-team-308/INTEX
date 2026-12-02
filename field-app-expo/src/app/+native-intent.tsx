export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (/^fieldappexpo:\/{2,3}auth(?:[?#]|$)/i.test(path)) {
    // AuthSession receives the original link separately. Keep its pending
    // request mounted and keep the authorization code out of Router screens.
    return initial ? '/' : null;
  }

  return path;
}
