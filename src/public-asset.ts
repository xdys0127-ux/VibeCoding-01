// Vite rewrites URLs in HTML and CSS. Use the same base for runtime URLs.
export function publicAsset(path: string) {
  return import.meta.env.BASE_URL + path.replace(/^\//, '')
}
