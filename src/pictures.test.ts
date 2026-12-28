// The pictures audit, kept as a test: every level, shell and host, along the hint route with one wrong move at each step.
// The Repo, Graph and Folder pictures and "Last change" must agree with the repository itself.
import { describe, expect, it } from 'vitest'
import { inspect } from './engine/git/local'
import { ancestors, findRepo } from './engine/git/model'
import { setInput } from './engine/session'
import type { ShellState } from './engine/shell'
import type { HostId, ShellId } from './engine/types'
import { levels } from './levels'
import { createStage, hintFocus, MAX_COMMITS, repoView, reset, run, setSession, showHint, type Stage, type TreeNode } from './stage'

const SHELLS: ShellId[] = ['gitbash', 'powershell', 'zsh']
const TEAM = 'https://github.com/juniper-studio/juniper-bakery.git'
const WRONG_MOVES = [
  'cd ..', 'mkdir tmp', 'echo "x" > extra.txt', 'rm -rf .git', 'git init', 'git status', 'git add .', 'git commit -m "x"',
  'git restore --staged .', 'git switch main', 'git switch -c side', 'git branch -m trunk', 'git branch -D main', 'git reset --hard HEAD~1',
  'git merge side', 'git pull', 'git fetch', 'git push', 'git tag t1', 'git config pull.rebase false', `git remote add team ${TEAM}`, `git clone ${TEAM}`,
]

const type = (stage: Stage, ...lines: string[]) => lines.reduce((next, line) => run(setSession(next, setInput(next.session, line))), stage)

/** Everything a command can change, written so that the order of files and names doesn't matter. */
const snapshot = ({ cwd, fs, git }: ShellState) =>
  JSON.stringify([cwd, fs, git.servers, git.signedIn, git.pulls, git.releases, git.serverTags, git.globalConfig], (_, value) =>
    value instanceof Map ? [...value].sort(([a], [b]) => String(a).localeCompare(String(b))) : value instanceof Set ? [...value].sort() : value,
  )

const flat = (node: TreeNode): TreeNode[] => [node, ...node.children.flatMap(flat)]

/** What is wrong with the pictures at this moment. Empty when they tell the truth. */
function faults(stage: Stage): string[] {
  const out: string[] = []
  const { shell } = stage.session
  const view = repoView(shell)
  const found = findRepo(shell.fs, shell.cwd)

  for (const place of hintFocus(showHint(stage))) {
    if (place.startsWith('zone:') && view.kind !== 'repo') out.push(`hint lights ${place} outside a repository`)
    if (place.startsWith('branch:') && !(view.kind === 'repo' && view.lanes.some((lane) => `branch:${lane.branch}` === place))) out.push(`hint lights missing ${place}`)
  }
  if (view.kind !== 'repo' || !found) return out

  const { root, repo } = found
  const seen = inspect({ git: shell.git, fs: shell.fs, root, repo })
  const kind = new Map(view.working.map((file) => [file.path, file.kind]))
  for (const path of seen.unmerged) if (kind.get(path) !== 'conflict') out.push(`${path} is conflicted but reads ${kind.get(path)}`)
  for (const path of seen.untracked) if (!seen.ignored.includes(path) && kind.get(path) !== 'untracked') out.push(`${path} is untracked but reads ${kind.get(path)}`)
  for (const change of seen.unstaged) if (!seen.unmerged.includes(change.path) && kind.get(change.path) !== change.kind) out.push(`${change.path} is ${change.kind} but reads ${kind.get(change.path)}`)
  const staged = (list: readonly { path: string; kind: string }[]) => list.map((change) => `${change.kind} ${change.path}`).sort().join()
  if (staged(view.staged) !== staged(seen.staged)) out.push(`staging area shows ${staged(view.staged)}, git has ${staged(seen.staged)}`)

  for (const node of flat(view.tree)) {
    if (node.dir || !node.path.startsWith(`${root}/`)) continue
    const chip = kind.get(node.path.slice(root.length + 1))
    if (chip === 'conflict' && node.state !== 'conflict') out.push(`Folder shows ${node.name} as ${node.state}, Repo as conflict`)
    if ((chip === 'untracked' || chip === 'modified') && node.state !== 'changed') out.push(`Folder shows ${node.name} as ${node.state}, Repo as ${chip}`)
  }

  const onHead = ancestors(shell.git, 'branch' in repo.head ? repo.branches.get(repo.head.branch) : repo.head.detached)
  if (view.log.length !== Math.min(onHead.size, MAX_COMMITS)) out.push(`list shows ${view.log.length} of ${onHead.size} commits`)
  if (view.log.length + view.older !== onHead.size) out.push(`list counts ${view.older} older commits, ${onHead.size - view.log.length} are hidden`)

  const reached = new Set([...repo.branches.values(), ...repo.tracking.values()].flatMap((id) => [...ancestors(shell.git, id)]))
  if (view.commits.length !== reached.size) out.push(`graph draws ${view.commits.length} of ${reached.size} commits`)
  if (view.lanes.length !== repo.branches.size) out.push('graph misses a branch')
  for (const lane of view.lanes) if (repo.branches.get(lane.branch) && !lane.tip) out.push(`branch ${lane.branch} has no label`)
  for (const remote of view.remotes) if (!remote.tip) out.push(`${remote.name} has no label`)
  // A tag on history no branch reaches is left out, as plain `git log` leaves it out.
  for (const [name, tag] of repo.tags ?? []) if (reached.has(tag.target) && !view.tags.some((each) => each.name === `tag: ${name}` && each.tip)) out.push(`tag ${name} has no label`)
  return out
}

describe('the pictures match the repository', () => {
  for (const listed of levels)
    for (const host of (listed.forHost ? ['github', 'gitlab'] : ['github']) as HostId[])
      for (const shell of SHELLS)
        it(`level ${listed.id} (${shell}, ${host})`, () => {
          const wrong = new Set<string>()
          let at = createStage(listed, shell, false, host)
          const route = at.level.step(at.session.shell).commands ?? []
          for (let step = 0; step <= route.length; step++) {
            const here = route.slice(0, step).join(' ; ')
            for (const fault of faults(at)) wrong.add(`${fault} | after ${here}`)
            for (const move of [...WRONG_MOVES, ...(step < route.length ? [route[step]] : [])]) {
              const next = type(at, move)
              for (const fault of faults(next)) wrong.add(`${fault} | after ${here} ; ${move}`)
              const moved = snapshot(next.session.shell) !== snapshot(at.session.shell)
              if (moved !== next.changed.length > 0) wrong.add(`Last change says ${next.changed.join(' ') || 'nothing'}, state ${moved ? 'changed' : 'did not change'} | after ${here} ; ${move}`)
            }
            if (step < route.length) at = type(at, route[step])
          }
          expect([...wrong]).toEqual([])
          expect(faults(reset(at))).toEqual([])
        })
})
