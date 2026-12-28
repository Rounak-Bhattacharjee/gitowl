// Data for the homepage, all from the real levels and the real engine.
import { gitCommands } from './engine/git'
import { createSession, enter, setInput } from './engine/session'
import type { Line, ShellId } from './engine/types'
import { inSet, levelNumber, levels, type Level, type SetId } from './levels'
import { nextLevel, record, type Progress } from './progress'
import { strings } from './strings'

export type CardStatus = 'done' | 'next' | 'progress' | 'fresh' | 'locked'

export type LevelCard = {
  id: number
  /** Where the level stands in its own set, counting from 1: what the card shows. */
  number: number
  title: string
  chapter: string
  tags: string
  status: CardStatus
  stars: number
  goalsMet: number
  goalsTotal: number
  started: boolean
  playable: boolean
}

/**
 * The level Play opens: the next one to pass in this set. A finished set leads on to the other one (owner 2026-12-28),
 * and `crosses` says so. With both finished there is nothing next: Play goes back to this set's first level.
 */
export function levelToPlay(progress: Progress, set: SetId): { level: Level; crosses: boolean; replay: boolean } {
  const nextIn = (each: SetId) => {
    const id = nextLevel(progress, inSet(levels, each).map((level) => level.id))
    return levels.find((level) => level.id === id)
  }
  const here = nextIn(set)
  const there = here ? undefined : nextIn(set === 'rookie' ? 'pro' : 'rookie')
  return { level: here ?? there ?? inSet(levels, set)[0], crosses: !!there, replay: !here && !there }
}

export const shortTitle = (title: string) => title.replace(/^Level \d+: /, '')

export function levelCards(progress: Progress, next: number | undefined, set: SetId): LevelCard[] {
  const text = strings.home.path
  return inSet(levels, set).map((level) => {
    const saved = record(progress, level.id)
    const status: CardStatus = saved.passed ? 'done' : level.id === next ? 'next' : saved.started ? 'progress' : 'fresh'
    return {
      id: level.id,
      number: levelNumber(level),
      title: shortTitle(level.title),
      chapter: strings.header.chapters[level.chapter],
      tags: text.tags[level.id - 1],
      status,
      stars: saved.stars,
      goalsMet: saved.goalsMet,
      goalsTotal: saved.goalsTotal || level.pills.length,
      started: saved.started,
      playable: true,
    }
  })
}

/** Runs commands in a real session and returns every line the terminal would show. */
export function sampleSession(level: Level, shell: ShellId, commands: readonly string[]) {
  let session = createSession(level.start(shell))
  for (const command of commands) session = enter(setInput(session, command), gitCommands)
  return session
}

export const sampleRun = (level: Level, shell: ShellId, commands: readonly string[]): Line[] => sampleSession(level, shell, commands).scrollback

// Commands inside a sentence are set in the code font, so "--hard" never renders as a dash.
const COMMAND = /(git [a-z]+(?: --[a-z]+)?(?: HEAD~\d+)?)/g
export function splitCommands(text: string) {
  return text.split(COMMAND).map((part, index) => ({ part, code: index % 2 === 1 }))
}
