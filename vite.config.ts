import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // 404.html loads the app too, so a bad address gets the same header, fonts and theme.
  build: { rollupOptions: { input: { main: 'index.html', notFound: '404.html' } } },
  // The dark-token test reads tokens.css as text, so tests must not blank it.
  test: { css: { include: [/tokens\.css/] } },
})
