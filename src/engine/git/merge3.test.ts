import { describe, expect, it } from 'vitest'
import { hasMarkers, merge3 } from './merge3'

// Every expected file below was produced by real git 2.56.0.windows.3 (git merge, default conflict style).
const merged = (base: string, ours: string, theirs: string) => merge3(base, ours, theirs, 'HEAD', 'feature')

describe('merge3', () => {
  it('combines changes on lines that are apart', () => {
    expect(merged('a\nb\nc\nd\n', 'A\nb\nc\nd\n', 'a\nb\nc\nD\n')).toEqual({ text: 'A\nb\nc\nD\n', conflicts: 0 })
  })

  it('takes a change made by one side only', () => {
    expect(merged('a\nb\n', 'a\nb\n', 'a\nB\n')).toEqual({ text: 'a\nB\n', conflicts: 0 })
    expect(merged('a\nb\n', 'x\nb\n', 'a\nb\n')).toEqual({ text: 'x\nb\n', conflicts: 0 })
  })

  it('accepts two identical changes', () => {
    expect(merged('a\nb\n', 'a\nB\n', 'a\nB\n')).toEqual({ text: 'a\nB\n', conflicts: 0 })
  })

  it('marks the same line changed two ways, keeping the lines around it', () => {
    const base = '<p>Open daily</p>\n<p>Hours: 9 to 5</p>\n'
    const ours = '<h1>Banner</h1>\n<p>Open daily</p>\n<p>Hours: 8 to 4</p>\n'
    const theirs = '<p>Open daily</p>\n<p>Hours: 9 to 6</p>\n'
    expect(merged(base, ours, theirs)).toEqual({
      text: '<h1>Banner</h1>\n<p>Open daily</p>\n<<<<<<< HEAD\n<p>Hours: 8 to 4</p>\n=======\n<p>Hours: 9 to 6</p>\n>>>>>>> feature\n',
      conflicts: 1,
    })
  })

  it('treats changes on neighbouring lines as a conflict', () => {
    expect(merged('a\nb\nc\n', 'A\nb\nc\n', 'a\nB\nc\n').text).toBe('<<<<<<< HEAD\nA\nb\n=======\na\nB\n>>>>>>> feature\nc\n')
  })

  it('treats two different lines added at the same place as a conflict', () => {
    expect(merged('a\n', 'a\nx\n', 'a\ny\n').text).toBe('a\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> feature\n')
  })

  it('keeps agreed lines outside the markers', () => {
    expect(merged('a\nb\nc\n', 'a\nB\nc\nX\n', 'a\nB\nc\nY\n').text).toBe('a\nB\nc\n<<<<<<< HEAD\nX\n=======\nY\n>>>>>>> feature\n')
    expect(merged('a\nb\nc\n', 'a\nX\nb\nc\n', 'a\nY\nb\nc\n').text).toBe('a\n<<<<<<< HEAD\nX\n=======\nY\n>>>>>>> feature\nb\nc\n')
  })

  it('finds marker lines, and only lines that start with them', () => {
    expect(hasMarkers('a\n<<<<<<< HEAD\nb\n')).toBe(true)
    expect(hasMarkers('a\n=======\nb\n')).toBe(true)
    expect(hasMarkers('a\n>>>>>>> abc\n')).toBe(true)
    expect(hasMarkers('a <<<<<<< b\n')).toBe(false)
    expect(hasMarkers('<<<<<< six\n')).toBe(false)
  })
})
