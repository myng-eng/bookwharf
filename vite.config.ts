import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VERSION } from './src/version'

const TITLE = { desktop95: 'Bookwharf 95', classic: 'Bookwharf' }

// Relative base, so the build works under any GitHub Pages path.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'version',
      // Points the page at the chosen app before the build reads it, so only that app is bundled.
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => html.replace('/src/APP/main.tsx', `/src/${VERSION}/main.tsx`).replace('%TITLE%', TITLE[VERSION]),
      },
    },
  ],
})
