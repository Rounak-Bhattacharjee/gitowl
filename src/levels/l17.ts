// Pro level 9: tag the launch commit (not the newest one), push the tag, publish a release for it. Both hosts.
import { releasesOf, serverKey, serverTagsOf, short, type Tag } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import type { HostId } from '../engine/types'
import { hosts, strings } from '../strings'
import { build, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { rookieDoneOn, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l17
const ROOT = SITE
const TAG = 'v1.0.0'
const LAUNCH = 'Add order page'
const UNFINISHED = 'Start the summer menu'
/** The branches on the team repository when the level begins. Any other means something was pushed that should not be. */
const BRANCHES = ['main', 'newsletter']

const find = (state: ShellState, message: string) => [...state.git.commits.values()].find((commit) => commit.message === message)?.id

function make(host: HostId): Level {
  const w = hosts[host]
  const key = serverKey(TEAM_URLS[host])!
  const server = (state: ShellState) => state.git.servers.get(key)
  const launch = (state: ShellState) => find(state, LAUNCH)
  const unfinished = (state: ShellState) => find(state, UNFINISHED)
  const localTag = (state: ShellState) => repoAt(state, ROOT)?.tags?.get(TAG)
  const hostTags = (state: ShellState) => serverTagsOf(state.git, key)
  const release = (state: ShellState) => releasesOf(state.git, key).find((each) => each.tag === TAG)
  /** Annotated (it has a message) and on the launch commit. */
  const good = (state: ShellState, tag: Tag | undefined) => !!tag && !!tag.message && !!launch(state) && tag.target === launch(state)

  const strayReleases = (state: ShellState) => releasesOf(state.git, key).filter((each) => each.tag !== TAG).map((each) => each.tag)
  const strayTags = (state: ShellState) => [...hostTags(state).keys()].filter((name) => name !== TAG && !strayReleases(state).includes(name))
  const sameBranches = (state: ShellState) => [...(server(state)?.keys() ?? [])].sort().join() === BRANCHES.join()
  /** Main on the team repository is as Mia left it, no other branch, and nothing else was tagged or released. */
  const tidy = (state: ShellState) =>
    !!unfinished(state) && server(state)?.get('main') === unfinished(state) && sameBranches(state) && !strayReleases(state).length && !strayTags(state).length

  const tagged = (state: ShellState) => good(state, localTag(state))
  const pushed = (state: ShellState) => good(state, hostTags(state).get(TAG)) && tidy(state)
  const released = (state: ShellState) => !!release(state)?.notes.trim() && pushed(state)

  const drop = (name: string) => `${w.tool} release delete ${name} --yes ${w.tool === 'gh' ? '--cleanup-tag' : '--with-tag'}`

  function look(state: ShellState): Step {
    const t = text.step
    if (level.goals.every((goal) => goal.check(state))) return done(t.done)
    if (!repoAt(state, ROOT) || !launch(state) || !unfinished(state)) return lost(t.repoGone)
    if (server(state)?.get('main') !== unfinished(state)) return lost(t.mainChanged)
    if (!sameBranches(state)) return lost(t.branches)

    const commands: string[] = []
    let say: string | undefined
    let how = ''
    const first = (s: string, h: string) => {
      if (say === undefined) {
        say = s
        how = h
      }
    }

    // What is on the team repository comes first: a wrong release or tag has to go before the right one can come.
    let onHost = hostTags(state).get(TAG)
    let madeRelease = release(state)
    const stray = [...strayReleases(state), ...strayTags(state)]
    for (const name of strayReleases(state)) commands.push(drop(name))
    for (const name of strayTags(state)) commands.push(`git push --delete origin ${name}`)
    if (stray.length) first(t.stray(stray.join(', ')), t.strayHow(w))
    if (madeRelease && !(good(state, onHost) && madeRelease.notes.trim())) {
      const wrongTag = !good(state, onHost)
      if (wrongTag) commands.push(w.releaseDrop)
      // glab updates a release that is there; gh refuses, so there it has to go first.
      else if (w.id === 'github') commands.push(w.releaseDropKeepTag)
      first(wrongTag ? t.trap : t.noNotes, wrongTag ? t.trapHow(w) : t.noNotesHow(w))
      if (wrongTag) onHost = undefined
      madeRelease = undefined
    }
    if (onHost && !good(state, onHost)) {
      commands.push(`git push --delete origin ${TAG}`)
      first(t.hostWrong, t.hostWrongHow)
      onHost = undefined
    }

    let mine = localTag(state)
    if (mine && !good(state, mine)) {
      commands.push(`git tag -d ${TAG}`)
      first(mine.target === launch(state) ? t.light : t.wrongCommit, mine.target === launch(state) ? t.lightHow : t.wrongCommitHow)
      mine = undefined
    }
    if (!mine) {
      commands.push('git log --oneline', `git tag -a ${TAG} -m "${text.tagMessage}" ${short(launch(state)!)}`)
      first(t.start, t.startHow)
    }
    if (!onHost) {
      commands.push(`git push origin ${TAG}`)
      first(t.push, t.pushHow)
    }
    if (!madeRelease) {
      commands.push(`${w.releaseCreate} ${TAG} --notes "${text.notes}"`)
      first(t.release(w), t.releaseHow(w))
    }
    return { say: say ?? t.start, how, then: t.then, commands, focus: ['branch:main'] }
  }

  const level: Level = {
    id: 17,
    set: 'pro',
    chapter: 5,
    title: text.title,
    report: text.report,
    takeaway: text.takeaway,
    welcome: text.welcome,
    note: text.note(w),
    words: text.words,
    learn: text.learn(w),
    pills: onePerGoal(text.pills),
    debrief: text.debrief(w),
    start: (shell) =>
      build(
        shell,
        siteFiles(),
        ROOT,
        [
          ...rookieDoneOn(host),
          // The order page, merged and pushed: the launch.
          "echo '<h1>Order</h1>' > order.html",
          "echo '<p>Bread box  $8.00</p>' >> order.html",
          "echo '<p>Jam  $4.00</p>' >> order.html",
          "echo '<p>Total  $12.00</p>' >> order.html",
          'git add order.html',
          `git commit -m "${LAUNCH}"`,
          'git push',
          // Then one more commit nobody has checked.
          "echo '<h1>Summer menu</h1>' > summer.html",
          "echo '<p>Peach tart  price to come</p>' >> summer.html",
          'git add summer.html',
          `git commit -m "${UNFINISHED}"`,
          'git push',
        ],
        Object.values(TEAM_URLS),
      ),
    goals: [
      { text: text.goals(w)[0], check: tagged },
      { text: text.goals(w)[1], check: pushed },
      { text: text.goals(w)[2], check: released },
    ],
    step: (state) => inProject(state, look(state)),
    chips: () => ['git log --oneline', 'git tag', 'git tag -a v1.0.0 -m "" ', 'git push origin v1.0.0', `${w.releaseCreate} v1.0.0 --notes ""`, w.releaseList],
    realWorld: () => text.realWorld(w),
    forHost: make,
  }
  return level
}

export const l17 = make('github')
