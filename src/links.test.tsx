import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Header } from './components/Header'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'

describe('links off the homepage', () => {
  it('lead "Levels" to the homepage list, not its top', () => {
    const html = renderToStaticMarkup(
      <>
        <SiteHeader page="learn" progress={{ xp: 0, streak: 0 }} theme="light" onTheme={() => {}} />
        <Header id={3} xp={0} streak={0} theme="light" onTheme={() => {}} />
        <SiteFooter />
      </>,
    )
    // Site header twice (bar and phone row), level header once, footer once.
    expect(html.match(/href="#path"/g)).toHaveLength(4)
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
