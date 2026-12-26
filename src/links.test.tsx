import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Header } from './components/Header'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'

describe('links off the homepage', () => {
  it('offer Home in the headers, and keep "Levels" in the footer leading to the list', () => {
    const html = renderToStaticMarkup(
      <>
        <SiteHeader page="learn" progress={{ xp: 0, streak: 0 }} theme="light" onTheme={() => {}} />
        <Header id={3} xp={0} streak={0} theme="light" onTheme={() => {}} />
        <SiteFooter />
      </>,
    )
    // Only the footer still points at the list.
    expect(html.match(/href="#path"/g)).toHaveLength(1)
    expect(html).toContain('>Home</a>')
    expect(html).not.toContain('href="#how"')
  })

  it('keep the footer Logbook link on the level behind the page', () => {
    expect(renderToStaticMarkup(<SiteFooter logbookHref="#/logbook/5" />)).toContain('href="#/logbook/5"')
  })
})

describe('skip link', () => {
  it('is on the site header and the level header', () => {
    const html = renderToStaticMarkup(
      <>
        <SiteHeader page="logbook" progress={{ xp: 0, streak: 0 }} theme="light" onTheme={() => {}} />
        <Header id={1} xp={0} streak={0} theme="light" onTheme={() => {}} />
      </>,
    )
    expect(html.match(/class="skip"/g)).toHaveLength(2)
  })
})

describe('header logo', () => {
  // A new page makes a new logo image: drawn in the same frame, it does not blink blank on iPhone.
  it('is drawn at once on the site header and the level header', () => {
    const html = renderToStaticMarkup(
      <>
        <SiteHeader page="home" progress={{ xp: 0, streak: 0 }} theme="light" onTheme={() => {}} />
        <Header id={1} xp={0} streak={0} theme="light" onTheme={() => {}} />
      </>,
    )
    expect(html.match(/<img src="\/logo-dark.webp"[^>]*decoding="sync"/g)).toHaveLength(2)
  })
})
