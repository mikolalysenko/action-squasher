import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts', 'bin/flat-action.ts'],
  format: ['esm'],
  dts: true,
  sourcemap: true,
  clean: true,
  target: 'node18',
  banner: ({ format }) => {
    if (format === 'esm') return {}
    return {}
  },
})
