import { rolldown } from 'rolldown'

const bundle = await rolldown({ input: 'src/main.ts', platform: 'browser' })
try {
  await bundle.write({ file: 'storybook.js', format: 'iife' })
} finally {
  await bundle.close()
}
