// Level 8: Mia made the team repository. Sign in, connect it as a remote, and push your newsletter branch with -u.
import { findRepo, serverKey } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, repoAt } from './setup'
import { history, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l8
const ROOT = SITE
const BRANCH = 'newsletter'
const TEAM = new Set(Object.values(TEAM_URLS).map((url) => serverKey(url)!))

/** Remote names whose address is the team repository, on either host, over HTTPS or SSH. */
const teamRemotes = (state: ShellState) => {
  const repo = repoAt(state, ROOT)
  return repo ? [...repo.remotes].filter(([, url]) => TEAM.has(serverKey(url) ?? '')).map(([name]) => name) : []
}

/** The newsletter commit is on the team repository, and newsletter's upstream points right at it. */
function pushed(state: ShellState) {
  const repo = repoAt(state, ROOT)
  const upstream = repo?.upstream.get(BRANCH)
  if (!repo || !upstream || !teamRemotes(state).includes(upstream.remote)) return false
  const server = state.git.servers.get(serverKey(repo.remotes.get(upstream.remote)!)!)
  return !!server && server.get(upstream.branch) === repo.branches.get(BRANCH)
}

const hostOf = (url: string) => serverKey(url)?.split('/')[0]

export const l8: Level = {
  id: 8,
  chapter: 2,
  title: text.title,
  report: text.report,
  welcome: text.welcome,
  note: text.note,
  learn: text.learn,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  start: (shell, setupDone = false) => {
    // Mia's pushes need a signed-in world; then the player gets their own sign-in state.
    const state = build(shell, siteFiles(), ROOT, [
      ...history.first, ...history.menu, ...history.pricing, ...history.newsletter, ...history.hours, ...history.merged,
      ...history.team, `git switch ${BRANCH}`,
    ], Object.values(TEAM_URLS))
    return { ...state, git: { ...state.git, signedIn: new Set(setupDone ? ['github.com'] : []) } }
  },
  goals: [
    { text: text.goals[0], check: (state) => teamRemotes(state).length > 0 },
    { text: text.goals[1], check: pushed },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['gh auth status', 'git remote -v'] },
    { text: text.hints[1], commands: [`git remote add origin ${TEAM_URLS.github}`] },
    { text: text.hints[2], commands: ['gh auth login', `git remote add origin ${TEAM_URLS.github}`, `git push -u origin ${BRANCH}`] },
  ],
  nudge: (state) => {
    if (pushed(state)) return text.nudges.done
    const repo = findRepo(state.fs, ROOT)?.repo
    const team = teamRemotes(state)
    if (!team.length) {
      const other = repo && [...repo.remotes.values()][0]
      if (other) return text.nudges.wrongUrl(other)
      return state.git.signedIn.size ? text.nudges.connect : text.nudges.signIn
    }
    const host = hostOf(repo!.remotes.get(team[0])!)!
    if (!state.git.signedIn.has(host)) return text.nudges.needSignIn(host === 'gitlab.com' ? 'glab' : 'gh', host)
    const key = serverKey(repo!.remotes.get(team[0])!)!
    const onServer = state.git.servers.get(key)?.get(BRANCH) === repo!.branches.get(BRANCH)
    return onServer ? text.nudges.noUpstream : text.nudges.push
  },
  focus: (state) => (teamRemotes(state).length ? `branch:${BRANCH}` : 'zone:commits'),
  chips: () => ['gh auth status', 'gh auth login', 'glab auth login', 'git remote -v', `git remote add origin ${TEAM_URLS.github}`, `git remote add origin ${TEAM_URLS.gitlab}`, `git push -u origin ${BRANCH}`],
  realWorld: () => text.realWorld,
}
