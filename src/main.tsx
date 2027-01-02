import '@fontsource/jersey-10/latin-400.css'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './tokens.css'
import './boot.css'
import './styles.css'
import './home.css'
import './pages.css'
import './levels.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { watchInput } from './inputMode'

watchInput()

const root = document.getElementById('root')!

// The loading screen is up from the start, so the page fades in over it.
if (root.querySelector('.boot'))
  new MutationObserver((_, drawn) => {
    drawn.disconnect()
    root.classList.add('is-arriving')
  }).observe(root, { childList: true })

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
