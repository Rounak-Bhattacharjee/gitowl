import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import packageJson from '../package.json?raw'
import notices from '../public/THIRD-PARTY-NOTICES.txt?raw'
import { Privacy } from './components/Privacy'
import { SiteFooter } from './components/SiteFooter'
import { STORAGE_KEY } from './progress'
import { strings } from './strings'

const noop = () => {}
const page = () => renderToStaticMarkup(<Privacy setProgress={noop} onCleared={noop} />)
const text = strings.privacy

describe('Privacy and terms page', () => {
  it('has one h1 and every section, each with a heading', () => {
    const html = page()
    expect(html.match(/<h1\b/g)).toHaveLength(1)
    for (const heading of [text.onDevice, text.leaves, text.feedback, text.host, text.clear, text.practice, text.risk, text.who, text.affiliation, text.licence, text.contact].map((part) => part.heading)) {
      expect(html).toMatch(new RegExp(`<h[12][^>]*>(<button[^>]*>.*?<span>)?${heading}(</span>.*?)?</(button|h2)>`))
    }
  })

  it('names the one saved item by its real key', () => {
    expect(page()).toContain(STORAGE_KEY)
    expect(text.onDevice.intro).toContain(STORAGE_KEY)
  })

  it('calls the buttons and the tick by the names the Logbook uses', () => {
    const { logbook, result } = strings
    for (const name of [logbook.export, logbook.testers.copy, logbook.testers.send]) expect(text.leaves.body).toContain(name)
    for (const words of [text.clear.body, text.clear.ask, logbook.resetAsk]) expect(words).toContain(result.realSummary)
  })

  it('has a Clear my data button that opens a confirm, and no confirm until pressed', () => {
    const html = page()
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain(`>${text.clear.button}</button>`)
    expect(html).not.toContain('<dialog')
  })

  it('shows no email address, and opens every outside link in a new tab safely', () => {
    const html = page()
    expect(html).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/)
    for (const [tag] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) expect(tag).toContain('rel="noopener noreferrer"')
    expect(html).toContain('href="/THIRD-PARTY-NOTICES.txt"')
  })

  it('says only what is true: no tracking claims beyond the code, and the host may keep visit details', () => {
    expect(text.host.body).toContain('may keep')
    // The host may set its own security cookies, so the page claims only what the game does.
    expect(text.lead).toContain('the game sets no cookies')
    expect(text.lead).not.toMatch(/has no cookies/i)
    expect(JSON.stringify(text)).not.toMatch(/\bnever (stores|keeps) your IP\b/i)
  })

  it('bolds each key phrase, which must exist in the text, and reads nothing as markup', () => {
    const words = JSON.stringify(text)
    for (const phrase of text.stress) expect(words).toContain(phrase)
    const html = page()
    expect(html).toContain('<strong>sets no cookies</strong>')
    expect(html).toContain('<strong>all rights reserved</strong>')
    expect(html).not.toContain('&lt;strong')
  })

  it('is linked from the footer', () => {
    expect(renderToStaticMarkup(<SiteFooter />)).toContain('href="#/privacy"')
    expect(renderToStaticMarkup(<SiteFooter />)).toContain(strings.home.footer.privacy)
  })
})

describe('third-party notices', () => {
  const dependencies = Object.keys(JSON.parse(packageJson).dependencies as Record<string, string>).sort()

  it('lists every shipped package and font: a new dependency has to be added here and in the notices file', () => {
    expect(dependencies).toEqual(['@fontsource-variable/bricolage-grotesque', '@fontsource/jersey-10', '@fontsource/jetbrains-mono', 'react', 'react-dom'])
    for (const name of ['React', 'React DOM', 'Scheduler', 'Bricolage Grotesque', 'Jersey 10', 'JetBrains Mono', 'MIT License', 'SIL Open Font License']) expect(notices).toContain(name)
  })
})
