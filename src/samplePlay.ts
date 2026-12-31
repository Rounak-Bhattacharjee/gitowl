// The first screen's terminal types its commands once. This works out what appears when, and runs the clock.
import { useEffect, useState, type RefObject } from 'react'
import type { Line, ShellId } from './engine/types'

const PROMPT_TONES = new Set(['user', 'host', 'path', 'branch'])
/** Git Bash's own prompt line (user, host, folder, branch): noise to a screen reader, which hears the commands and output. */
export const promptOnly = (line: Line) => line.some((s) => typeof s !== 'string') && line.every((s) => (typeof s === 'string' ? !s.trim() : PROMPT_TONES.has(s[0])))
export const lineText = (line: Line) => line.map((s) => (typeof s === 'string' ? s : s[1])).join('')

const TICK = 28 // ms for one typed letter
export const THINK = 14 // ticks before a command starts
export const REST = 8 // ticks between its last letter and the answer
const DONE = Number.MAX_SAFE_INTEGER

/** One printed line and the tick it appears at. A line with a command is cut into its prompt and the command. */
export type Played = { line: Line; from: number; head?: Line; command?: string }
export type Run = { id: ShellId; played: Played[]; /** when each command has answered */ answered: number[]; end: number }

export function script(id: ShellId, lines: readonly Line[], commands: readonly string[]): Run {
  let at = 0
  const answered: number[] = []
  const played = lines.map((line): Played => {
    const whole = lineText(line)
    const command = commands.find((each) => whole.endsWith(each))
    const from = at
    if (!command) {
      if (!promptOnly(line)) at += 3
      return { line, from }
    }
    let left = whole.length - command.length
    const head: Line[number][] = []
    for (const s of line) {
      const part = typeof s === 'string' ? s : s[1]
      if (left > 0) head.push(typeof s === 'string' ? part.slice(0, left) : [s[0], part.slice(0, left)])
      left -= part.length
    }
    at += THINK + command.length + REST
    answered.push(at)
    return { line, from, head, command }
  })
  return { id, played, answered, end: at + 6 }
}

const still = () => typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays the run once, when `watch` and the terminal's tabs are both on screen, and again after `replay`. Reduced motion: the finished picture. */
export function usePlay(run: Run, card: RefObject<HTMLElement | null>, watch: string) {
  const [pos, setPos] = useState(() => (still() ? DONE : 0))
  const [round, setRound] = useState(0) // 0 = waiting to be seen

  useEffect(() => {
    if (still() || !card.current) return
    const inView = new Set<Element>()
    const parts = card.current.querySelectorAll(`${watch}, .term-tabs`)
    const seen = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) isIntersecting ? inView.add(target) : inView.delete(target)
        if (inView.size < parts.length) return
        seen.disconnect()
        setRound((now) => now || 1)
      },
      { threshold: 0.9 },
    )
    parts.forEach((part) => seen.observe(part))
    return () => seen.disconnect()
  }, [card, watch])

  const { end } = run
  useEffect(() => {
    if (!round || still()) return
    const start = performance.now()
    setPos(0)
    const timer = setInterval(() => {
      const now = Math.floor((performance.now() - start) / TICK)
      if (now >= end) clearInterval(timer)
      setPos(now >= end ? DONE : now)
    }, TICK)
    return () => clearInterval(timer)
  }, [round, end])

  return { pos, replay: () => setRound((now) => now + 1) }
}
