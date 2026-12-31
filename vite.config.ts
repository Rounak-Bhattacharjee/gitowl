import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { bootInPage } from './build/boot.js'

export default defineConfig({
  plugins: [react(), bootInPage()],
  // 404.html loads the app too, so a bad address gets the same header, fonts and theme.
  build: {
    rolldownOptions: {
      input: { main: 'index.html', notFound: '404.html' },
      // React in its own file: it rarely changes, so a returning player keeps it cached after a new release.
      output: { codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] } },
    },
  },
  // Tests read these stylesheets as text (colours, no inline pictures), so the test runner must not blank them.
  test: { css: { include: [/tokens\.css/, /boot\.css/, /styles\.css/, /home\.css/] } },
})
