import { defineConfig } from 'vitest/config'
import solid from '@solidjs/vite-plugin'
import UnoCSS from 'unocss/vite'

export default defineConfig({
  plugins: [
    solid(),
    UnoCSS(),
  ],
  optimizeDeps: {
    exclude: ['@ui-sdk/core'],
  },
  test: {
    environment: 'happy-dom',
    globals: true,
  },
})
