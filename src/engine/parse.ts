// Turns a typed line into words. Text only: nothing here is ever evaluated or run.
export type Word = { text: string; glob: boolean }
export type Redirect = { append: boolean; target: Word }
export type Parsed =
  | { ok: true; words: Word[]; redirect?: Redirect }
  | { ok: false; reason: 'quote'; quote: string }
  | { ok: false; reason: 'target' }
  | { ok: false; reason: 'operator'; operator: string }
  | { ok: false; reason: 'placeholder'; placeholder: string }

// Fill-in-the-blank text copied from a guide, such as <repository-url>. Real tags such as <h1> are left alone.
const PLACEHOLDER = /<(?:[a-z]+(?:[-_ ][a-z]+)+|url|name|branch|file|path|message|folder|remote|commit)>/i

export function parse(line: string, escape: '\\' | '`'): Parsed {
  const placeholder = PLACEHOLDER.exec(line)
  if (placeholder) return { ok: false, reason: 'placeholder', placeholder: placeholder[0] }

  const words: Word[] = []
  let redirect: Redirect | undefined
  let pending: { append: boolean } | undefined
  let word: Word | undefined

  const add = (text: string) => {
    word ??= { text: '', glob: false }
    word.text += text
  }
  const end = () => {
    if (!word) return
    if (pending) {
      redirect = { append: pending.append, target: word }
      pending = undefined
    } else words.push(word)
    word = undefined
  }

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === ' ' || char === '\t') end()
    else if (char === '"' || char === "'") {
      add('')
      let closed = false
      for (i++; i < line.length; i++) {
        if (line[i] === char) {
          closed = true
          break
        }
        if (char === '"' && line[i] === escape && (line[i + 1] === '"' || line[i + 1] === escape)) i++
        add(line[i])
      }
      if (!closed) return { ok: false, reason: 'quote', quote: char }
    } else if (char === escape) {
      if (i + 1 < line.length) add(line[++i])
    } else if (char === '>') {
      end()
      if (pending) return { ok: false, reason: 'target' }
      const append = line[i + 1] === '>'
      if (append) i++
      pending = { append }
    } else if ('|;&<'.includes(char)) {
      return { ok: false, reason: 'operator', operator: line[i + 1] === char ? char + char : char }
    } else if (char === '#' && !word) break
    else {
      add(char)
      if (char === '*' || char === '?') word!.glob = true
    }
  }
  end()
  if (pending) return { ok: false, reason: 'target' }
  return { ok: true, words, redirect }
}
