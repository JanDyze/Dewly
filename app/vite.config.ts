import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const VERSION: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(VERSION) },
  // Might uses 5180 and Manna 5181; Dewly takes 5182 so all three can run at once.
  // The address must be in additional_redirect_urls in MigraineTracker/supabase/config.toml.
  server: { port: 5182, strictPort: true },
  preview: { port: 5182, strictPort: true },
})
