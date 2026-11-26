import { resolve } from 'node:path'
import { attachSalonServer } from './salon-server.mjs'

export const SALON_RUNTIME_FILES = [
  'server/salon-vite.mjs', 'server/salon-server.mjs', 'server/salon-room.mjs',
  'src/salon-world.ts', 'src/constellations.ts', 'src/assets/tarot-cards.json',
]

export function salonPlugin() {
  let runtimeFiles = []
  return {
    name: 'local-tarot-salon',
    configResolved(config) {
      runtimeFiles = SALON_RUNTIME_FILES.map(file => resolve(config.root, file).replaceAll('\\', '/'))
      // These rules run in Node, outside the browser's module graph. Explicit config
      // dependencies make Vite rebuild the backend too, including shared world rules.
      config.configFileDependencies = [...new Set([...config.configFileDependencies, ...runtimeFiles])]
    },
    configureServer(server) {
      server.watcher.add(runtimeFiles)
      if (server.httpServer) attachSalonServer(server.httpServer, server.middlewares)
    },
    configurePreviewServer(server) { attachSalonServer(server.httpServer, server.middlewares) },
  }
}
