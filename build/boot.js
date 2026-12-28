// Puts the loading screen inside the page itself. A phone draws nothing until every stylesheet in the page has arrived, so
// the sticker used to show no sooner than the whole game's styles, and on a slow connection not at all.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const HEADERS = '_headers'
/** A value as code inside a <script>: no "<", so nothing in it could close the tag early. */
const asCode = (value) => JSON.stringify(value).replace(/</g, '\\u003c')
const small = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').trim()

/** tokens.css without the tokens this css never uses, directly or through another token. */
export function usedTokens(tokens, css) {
  const plain = small(tokens)
  const uses = (text) => [...text.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name)
  const declared = [...plain.matchAll(/(--[\w-]+):([^;}]*)/g)]
  const keep = new Set()
  const add = (names) => names.forEach((name) => {
    if (keep.has(name)) return
    keep.add(name)
    declared.filter(([, other]) => other === name).forEach(([, , value]) => add(uses(value)))
  })
  add(uses(css))
  let left = plain.replace(/(--[\w-]+):[^;}]*;?/g, (all, name) => (keep.has(name) ? all : ''))
  // Rules, then media queries, that have nothing left in them.
  for (let before; before !== left; ) [before, left] = [left, left.replace(/[^{};]+\{\}/g, '')]
  return left
}

export function bootInPage() {
  let config
  // What the security header has to allow: these exact texts and nothing else inline.
  const allowed = { script: new Set(), style: new Set() }
  const inline = (kind, text, attributes = '') => {
    allowed[kind].add(`'sha256-${createHash('sha256').update(text).digest('base64')}'`)
    return `<${kind}${attributes}>${text}</${kind}>`
  }
  const read = (path) => readFileSync(join(config.root, path), 'utf8').replace(/\r\n/g, '\n')

  return {
    name: 'gitowl-boot',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const take = (pattern) => {
          const found = [...html.matchAll(pattern)].map(([, address]) => address)
          if (!found.length) throw new Error(`gitowl-boot: ${pattern} is not in the page`)
          html = html.replace(pattern, '')
          return found
        }
        const theme = '<script src="/theme-init.js"></script>'
        if (!html.includes(theme)) throw new Error('gitowl-boot: theme-init.js is not in the page')
        const styles = take(/\s*<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)
        const scripts = take(/\s*<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g)
        const css = small(read('src/boot.css'))
        // The game starts once its styles are here. If they never come, the reload screen does, in plain dress.
        const start = `const css = (href) => new Promise((done, fail) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', crossOrigin: '', href, onload: done, onerror: fail })))
Promise.all(${asCode(styles)}.map(css)).then(() => Promise.all(${asCode(scripts)}.map((file) => import(file))), () => document.documentElement.classList.add('is-plain'))`
        const head = [
          inline('script', read('public/theme-init.js')),
          inline('style', usedTokens(read('src/tokens.css'), css) + css),
          // Asked for at once, side by side, without holding up the first drawing.
          ...styles.map((href) => `<link rel="preload" as="style" crossorigin href="${href}">`),
          ...scripts.map((href) => `<link rel="modulepreload" crossorigin href="${href}">`),
          inline('script', start, ' type="module"'),
          `<noscript>${styles.map((href) => `<link rel="stylesheet" crossorigin href="${href}">`).join('')}</noscript>`,
        ]
        return html.replace(theme, () => head.join('\n    '))
      },
    },
    writeBundle({ dir }) {
      const file = join(dir, HEADERS)
      let text = readFileSync(file, 'utf8')
      for (const [kind, hashes] of Object.entries(allowed)) {
        const rule = `${kind}-src 'self'`
        if (!text.includes(rule)) throw new Error(`gitowl-boot: ${rule} is not in ${HEADERS}`)
        text = text.replace(rule, [rule, ...hashes].join(' '))
      }
      writeFileSync(file, text)
    },
  }
}
