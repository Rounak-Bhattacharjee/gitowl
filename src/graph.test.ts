import { describe, expect, it } from 'vitest'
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
