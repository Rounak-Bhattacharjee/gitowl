import '@fontsource/jersey-10/latin-400.css'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './tokens.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { watchInput } from './inputMode'

watchInput()

const root = document.getElementById('root')!

// When the loading screen was up, the page fades in over it. A fast visit never saw it, so nothing fades.
if ([...root.querySelectorAll('.boot > *')].some((screen) => getComputedStyle(screen).visibility === 'visible')) {
  new MutationObserver((_, drawn) => {
    drawn.disconnect()
    root.classList.add('is-arriving')
  }).observe(root, { childList: true })
}

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
