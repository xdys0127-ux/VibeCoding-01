import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { salonPlugin } from './server/salon-vite.mjs'

export default defineConfig(({ command, isPreview, mode }) => {
  const pages = mode === 'pages'
  const pagesBase = process.env.PAGES_BASE_PATH ?? '/VibeCoding-01'
  // Build/preview and the isolated HTTP test fixture do not need local secrets.
  let https
  if (command === 'serve' && !isPreview && mode !== 'test') {
    try {
      https = {
        key: readFileSync(new URL('./.certs/dev-key.pem', import.meta.url)),
        cert: readFileSync(new URL('./.certs/dev-cert.pem', import.meta.url)),
      }
    } catch (cause) {
      throw new Error('개발용 HTTPS 인증서를 읽을 수 없습니다. npm run https:setup 을 먼저 실행하세요.', { cause })
    }
  }
  return {
    base: pages && pagesBase ? pagesBase + '/' : '/',
    // Prepare the lazy AR exporter before the first placement request in development.
    optimizeDeps: { include: ['three/addons/exporters/USDZExporter.js'] },
    server: {
      host: '0.0.0.0',
      https,
      fs: {
        // Preserve Vite's default deny rules and also protect the whole CA directory.
        deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/.certs/**', '**/scripts/.tools/**'],
      },
    },
    plugins: pages ? [] : [salonPlugin()],
  }
})
