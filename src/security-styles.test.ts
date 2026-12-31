import { describe, expect, it } from 'vitest'
import home from './home.css?raw'
import styles from './styles.css?raw'
import tokens from './tokens.css?raw'

// The Content-Security-Policy in public/_headers allows pictures from our own files only. A picture written into a
// stylesheet shows on the dev server and is missing on the live site.
describe('stylesheets', () => {
  it.each([['home.css', home], ['styles.css', styles], ['tokens.css', tokens]])('%s holds no inline picture, and stops the build from making one', (_, css) => {
    expect(css.length).toBeGreaterThan(1000)
    expect(css).not.toContain('url("data:')
    for (const [url] of css.matchAll(/url\([^)]*\.svg[^)]*\)/g)) expect(url).toContain('?no-inline')
  })
})
