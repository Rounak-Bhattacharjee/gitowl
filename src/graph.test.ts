import { describe, expect, it } from 'vitest'
import { gitCommands } from './engine/git'
import { execute } from './engine/shell'
import { levels } from './levels'
import { l9 } from './levels/l9'
import { repoView } from './stage'

describe('the graph of the history Pro starts from', () => {
  const view = repoView(l9.start('gitbash'))
  if (view.kind !== 'repo') throw new Error('expected a repository')
  const at = (subject: string) => view.commits.find((commit) => commit.subject === subject)!

  it('shows every commit, down to the first', () => {
    expect(view.commits).toHaveLength(7)
    expect(at('First version').col).toBe(0)
  })

  it('keeps main in one column and each other line in its own', () => {
    const main = ["Merge branch 'pricing'", 'Add opening hours', 'Add menu link and styles', 'First version'].map((subject) => at(subject).row)
    expect(main).toEqual([0, 0, 0, 0])
    expect(at('Add newsletter form').row).toBe(at('Add newsletter styles').row)
    expect(new Set([0, at('Add newsletter form').row, at('Add pricing page').row]).size).toBe(3)
  })

  it('gives the merge both parents, with the merged line marked', () => {
    const merge = at("Merge branch 'pricing'")
    const into = view.edges.filter((edge) => edge.to.col === merge.col)
    expect(into.map((edge) => [edge.from.col, !!edge.merge])).toEqual([[at('Add opening hours').col, false], [at('Add pricing page').col, true]])
  })
})

describe('tags in the pictures', () => {
  const play = (lines: string[]) => {
    let state = levels.find((level) => level.id === 17)!.start('gitbash')
    for (const line of lines) state = execute(state, line, gitCommands).state
    return repoView(state)
  }
  const none = play([])
  const tagged = play(['git tag -a v1.0.0 -m "Launch" HEAD~1'])
  if (none.kind !== 'repo' || tagged.kind !== 'repo') throw new Error('expected a repository')

  it('shows no tag before one is made', () => {
    expect(none.tags).toEqual([])
    expect(none.log.flatMap((entry) => entry.refs).some((ref) => ref.kind === 'tag')).toBe(false)
  })

  it('puts the tag on the launch commit in the graph and in the repo list, not on the newest commit', () => {
    const launch = tagged.commits.find((commit) => commit.subject === 'Add order page')!
    expect(tagged.tags).toEqual([{ name: 'tag: v1.0.0', tip: { col: launch.col, row: launch.row } }])
    const [newest, second] = tagged.log
    expect(newest.refs.some((ref) => ref.kind === 'tag')).toBe(false)
    expect(second.refs).toEqual([{ name: 'tag: v1.0.0', kind: 'tag' }])
  })
})
