import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Header, REPO_URL } from './components/Header'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'
import { strings } from './strings'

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

describe('footer', () => {
  const html = renderToStaticMarkup(<SiteFooter />)
  const navs = [...html.matchAll(/<nav class="foot-group" aria-labelledby="([^"]+)">([\s\S]*?)<\/nav>/g)]

  it('has two link groups, each a nav named by its visible label, and no headings', () => {
    expect(navs).toHaveLength(2)
    const names = navs.map(([, id]) => html.match(new RegExp(`id="${id}">([^<]+)<`))?.[1])
    expect(names).toEqual([strings.home.footer.game, strings.home.footer.help])
    expect(html).not.toMatch(/<h[1-6]/)
    expect(html).not.toContain('aria-label=')
  })

  it('puts Levels, Logbook and What the what! under Game, and Quick answers and Source under Help', () => {
    const [game, help] = navs.map(([, , body]) => body)
    expect(game).toContain('href="#path"')
    expect(game).toContain('href="#/logbook"')
    expect(game).toContain('href="#/learn"')
    expect(help).toContain('href="#/learn/faq"')
    expect(help).toContain(`href="${REPO_URL}"`)
  })

  it('keeps Privacy with the small print, outside the link groups', () => {
    const base = html.match(/<div class="foot-base">([\s\S]*?)<\/div>/)?.[1] ?? ''
    expect(base).toContain('href="#/privacy"')
    expect(navs.some(([, , body]) => body.includes('#/privacy'))).toBe(false)
  })

  it('shows the new-tab arrow on Source but hides it from screen readers, which hear it in words', () => {
    const [, help] = navs.map(([, , body]) => body)
    expect(help).toContain(`<span class="foot-out" aria-hidden="true">${strings.home.footer.out}</span>`)
    expect(help).toContain(`<span class="sr-only">${strings.home.footer.newTab}</span>`)
    expect(help).toContain('target="_blank" rel="noopener noreferrer"')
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
