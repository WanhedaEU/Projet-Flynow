import { defineConfig } from 'vite'
import cloudflarePages from '@hono/vite-cloudflare-pages'

export default defineConfig({
  plugins: [cloudflarePages()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
