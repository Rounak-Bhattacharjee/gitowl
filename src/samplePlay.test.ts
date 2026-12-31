import { describe, expect, it } from 'vitest'
import { sampleRun } from './home'
import { levels } from './levels'
import type { ShellId } from './engine/types'
import { lineText, script } from './samplePlay'

const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']
const sample = levels[3]
const run = (shell: ShellId) => {
  const commands = sample.step(sample.start(shell)).commands ?? []
  const lines = sampleRun(sample, shell, commands)
  return { commands, lines, ...script(shell, lines, commands) }
}

describe('the sample run that types itself', () => {
  it.each(SHELLS)('%s: types every command and loses no text', (shell) => {
    const { commands, lines, played } = run(shell)
    expect(played.flatMap(({ command }) => command ?? [])).toEqual(commands)
    expect(played.map(({ line, head, command }) => (head ? lineText(head) + command : lineText(line)))).toEqual(lines.map(lineText))
  })

  it.each(SHELLS)('%s: goes forward only and is over in five seconds, so it needs no pause button', (shell) => {
    const { played, answered, end } = run(shell)
    const starts = played.map(({ from }) => from)
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    expect(answered).toHaveLength(2)
    expect(end * 28).toBeLessThan(5000)
  })
})
