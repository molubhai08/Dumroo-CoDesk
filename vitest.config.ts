import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { setupFiles: ['tests/setup.ts'], environment: 'node', testTimeout: 20000, fileParallelism: false } })
