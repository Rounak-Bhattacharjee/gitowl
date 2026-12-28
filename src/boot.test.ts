// The loading screen travels inside the page (build/boot.js), so it has to carry every value it uses.
import { describe, expect, it } from 'vitest'
import { usedTokens } from '../build/boot.js'
import boot from './boot.css?raw'
import tokens from './tokens.css?raw'

describe('the loading screen inside the page', () => {
  it('keeps only the tokens it uses, also through other tokens, in light, dark and media rules', () => {
    const all = ':root { --a: var(--b); --b: 1px; --c: 2px; } :root[data-theme="dark"] { --b: 3px; --c: 4px; } @media (max-width: 1rem) { :root { --c: 5px; } }'
    expect(usedTokens(all, '.x { width: var(--a); }')).toBe(':root{--a: var(--b);--b: 1px;}:root[data-theme="dark"]{--b: 3px;}')
  })

  it('has a value for everything it uses', () => {
    const kept = usedTokens(tokens, boot)
    const names = new Set([...(boot + kept).matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name))
    expect(names.size).toBeGreaterThan(20)
    for (const name of names) expect(`${kept} ${boot}`, name).toMatch(new RegExp(`${name}:`))
  })

  it('stays small', () => {
    expect((usedTokens(tokens, boot) + boot).length).toBeLessThan(12_000)
  })
})
