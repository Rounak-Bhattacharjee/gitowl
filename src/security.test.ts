// Guards for the launch security rules: the headers file, no inline script, and no risky code patterns.
import { describe, expect, it } from 'vitest'
import headersFile from '../public/_headers?raw'
import indexHtml from '../index.html?raw'
import themeInit from '../public/theme-init.js?raw'

/** The headers under the `/*` block of public/_headers. */
function siteHeaders(): Record<string, string> {
  const block = headersFile.split(/\n(?=\S)/).find((part) => part.startsWith('/*')) ?? ''
  const entries = block
    .split('\n')
    .slice(1)
    .filter((line) => /^\s+[A-Za-z-]+:/.test(line))
    .map((line) => [line.slice(0, line.indexOf(':')).trim().toLowerCase(), line.slice(line.indexOf(':') + 1).trim()] as const)
  return Object.fromEntries(entries)
}

const directive = (csp: string, name: string) => csp.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name} `) || part === name)

describe('public/_headers', () => {
  const headers = siteHeaders()
  const csp = headers['content-security-policy'] ?? ''

  it('exists and sets the security headers for every page', () => {
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['referrer-policy']).toBeTruthy()
    expect(headers['permissions-policy']).toContain('camera=()')
    expect(headers['x-frame-options']).toBe('DENY')
  })

  it('has a CSP that allows only the site’s own files', () => {
    expect(directive(csp, 'default-src')).toBe("default-src 'self'")
    expect(directive(csp, 'script-src')).toBe("script-src 'self'")
    expect(directive(csp, 'connect-src')).toBe("connect-src 'none'")
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'")
    expect(directive(csp, 'object-src')).toBe("object-src 'none'")
  })

  it('blocks inline and remote scripts: no unsafe-inline, unsafe-eval, wildcard, data: or web address in any script rule', () => {
    expect(directive(csp, 'script-src')).not.toMatch(/unsafe-|\*|data:|https?:/)
    expect(csp).not.toMatch(/unsafe-eval|https?:|\*/)
  })
})

describe('the page and its scripts', () => {
  it('has no inline script: every script tag points at a file', () => {
    const scripts = [...indexHtml.matchAll(/<script\b([^>]*)>/g)]
    expect(scripts.length).toBeGreaterThan(0)
    for (const [, attributes] of scripts) expect(attributes).toMatch(/\bsrc=/)
  })

  it('has no inline styles or event handler attributes in the HTML', () => {
    expect(indexHtml).not.toMatch(/\sstyle=|\son[a-z]+=/i)
  })

  it('sets the theme from the same storage key the app saves under', () => {
    expect(themeInit).toContain("'gitowl.progress'")
  })
})

describe('code patterns', () => {
  const files = import.meta.glob(['./**/*.ts', './**/*.tsx', '!./**/*.test.*'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

  it.each([
    ['eval', /\beval\s*\(/],
    ['new Function', /new\s+Function\s*\(/],
    ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
    ['innerHTML or outerHTML', /\b(inner|outer)HTML\b/],
    ['document.write', /document\.write/],
    ['network calls', /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b\s*\(/],
    ['cookies', /document\.cookie/],
    ['service workers', /serviceWorker/],
  ])('has no %s in the app code', (_name, pattern) => {
    const hits = Object.entries(files).filter(([, text]) => pattern.test(text)).map(([path]) => path)
    expect(hits).toEqual([])
  })

  it('opens every new-tab link with noopener noreferrer', () => {
    for (const [path, text] of Object.entries(files)) {
      for (const [tag] of text.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) expect(tag, path).toContain('rel="noopener noreferrer"')
    }
  })
})
