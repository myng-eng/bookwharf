// Its own config: `npm test` does not look inside .claude, and this takes longer than a unit test should.
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: { include: ['*.check.ts'], testTimeout: 600_000, hookTimeout: 600_000 },
})
