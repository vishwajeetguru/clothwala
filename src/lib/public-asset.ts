/** Resolve public files under Vite's deployment base (including GitHub Pages). */
export function publicAsset(path: string): string {
  return import.meta.env.BASE_URL + path.replace(/^\/+/, '');
}
