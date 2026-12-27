import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Fade out the logo preloader from index.html once the app has mounted and the fonts are in.
// Both limits count from page start: at least 1.1 s (so the logo finishes drawing), and fonts get until 2.5 s.
// If the app itself took longer than that to load, it hides right away.
const MIN_VISIBLE_MS = 1100
const FONT_DEADLINE_MS = 2500

function hidePreloader() {
  const el = document.getElementById('preloader')
  if (!el) return
  const until = (ms: number) => new Promise(r => setTimeout(r, Math.max(0, ms - performance.now())))
  const fontsReady = Promise.race([document.fonts?.ready, until(FONT_DEADLINE_MS)])
  const minTime = until(MIN_VISIBLE_MS)
  Promise.all([fontsReady, minTime]).then(() => {
    el.classList.add('is-done')
    setTimeout(() => el.remove(), 500)
  })
}

hidePreloader()
