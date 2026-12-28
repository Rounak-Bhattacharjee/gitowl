import { describe, expect, it } from 'vitest'
import { chosen, conflictsIn, join, parse, settle } from './conflicts'

// The first file is what git 2.56.0.windows.3 wrote for the Pro 5 clash.
const FILE = '<h1>Banner</h1>\n<p>Open daily</p>\n<<<<<<< HEAD\n<p>Hours: 8 to 4</p>\n=======\n<p>Hours: 9 to 6</p>\n>>>>>>> c33b3c2d144fe2c9e09aea24256466fa51ec1813\n'

describe('conflicts in a file', () => {
  it('cuts the file into plain text and the conflict, and joins it back exactly', () => {
    const segments = parse(FILE)
    expect(segments).toEqual([
      { kind: 'text', text: '<h1>Banner</h1>\n<p>Open daily</p>\n' },
      { kind: 'conflict', ours: '<p>Hours: 8 to 4</p>\n', theirs: '<p>Hours: 9 to 6</p>\n', oursLabel: 'HEAD', theirsLabel: 'c33b3c2d144fe2c9e09aea24256466fa51ec1813' },
    ])
    expect(join(segments)).toBe(FILE)
    expect(conflictsIn(segments)).toBe(1)
  })

  it('finds several conflicts and text between them', () => {
    const text = `a\n<<<<<<< HEAD\nb\n=======\nB\n>>>>>>> feature\nc\n<<<<<<< HEAD\nd\n=======\nD\n>>>>>>> feature\n`
    expect(conflictsIn(parse(text))).toBe(2)
    expect(join(parse(text))).toBe(text)
    expect(settle(text, [undefined, 'incoming'])).toBe('a\n<<<<<<< HEAD\nb\n=======\nB\n>>>>>>> feature\nc\nD\n')
    expect(settle(text, ['both', 'current'])).toBe('a\nb\nB\nc\nd\n')
    expect(settle(text, [])).toBe(text)
  })

  it('accepts current, incoming or both', () => {
    expect(settle(FILE, ['current'])).toBe('<h1>Banner</h1>\n<p>Open daily</p>\n<p>Hours: 8 to 4</p>\n')
    expect(settle(FILE, ['incoming'])).toBe('<h1>Banner</h1>\n<p>Open daily</p>\n<p>Hours: 9 to 6</p>\n')
    expect(settle(FILE, ['both'])).toBe('<h1>Banner</h1>\n<p>Open daily</p>\n<p>Hours: 8 to 4</p>\n<p>Hours: 9 to 6</p>\n')
    expect(conflictsIn(parse(settle(FILE, ['both'])))).toBe(0)
  })

  it('both puts a missing line ending between the sides', () => {
    expect(chosen({ kind: 'conflict', ours: 'a', theirs: 'b\n', oursLabel: '', theirsLabel: '' }, 'both')).toBe('a\nb\n')
  })

  it('leaves marker lines that are not a whole conflict as plain text', () => {
    for (const text of ['<<<<<<< HEAD\nonly\n', 'x\n=======\ny\n', '>>>>>>> a\n', '<<<<<<< a\n<<<<<<< b\n=======\nc\n>>>>>>> b\n']) {
      expect(join(parse(text))).toBe(text)
    }
    expect(conflictsIn(parse('<<<<<<< HEAD\nonly\n'))).toBe(0)
  })

  it('has no conflicts in a clean file, an empty file or a file with the markers indented', () => {
    expect(parse('')).toEqual([])
    expect(conflictsIn(parse('plain\n'))).toBe(0)
    expect(conflictsIn(parse('  <<<<<<< HEAD\n  =======\n  >>>>>>> x\n'))).toBe(0)
  })

  it('copes with Windows line endings', () => {
    const text = '<<<<<<< HEAD\r\na\r\n=======\r\nb\r\n>>>>>>> x\r\n'
    expect(conflictsIn(parse(text))).toBe(1)
    expect(settle(text, ['incoming'])).toBe('b\r\n')
  })
})
