import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // The dark-token test reads tokens.css as text, so tests must not blank it.
  test: { css: { include: [/tokens\.css/] } },
})
