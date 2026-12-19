// Level 8: Mia made the team repository. Sign in, connect it as a remote, and push your newsletter branch with -u.
import { serverKey } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { history, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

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

function launch(state: ShellState): Step {
  const t = text.step
  if (pushed(state)) return done(t.done)
  const repo = repoAt(state, ROOT)
  if (!repo?.branches.has(BRANCH)) return lost(t.branchGone)

  const signedIn = (host: string) => state.git.signedIn.has(host)
  const team = teamRemotes(state)
  const [otherName, otherUrl] = [...repo.remotes][0] ?? []
  // A connected remote decides the host; otherwise the one already signed in to, or the one the player aimed at.
  const name = team.find((each) => signedIn(hostOf(repo.remotes.get(each)!)!)) ?? team[0]
  const aimed = !signedIn('github.com') && (signedIn('gitlab.com') || !!otherUrl?.includes('gitlab'))
  const host = name ? hostOf(repo.remotes.get(name)!)! : aimed ? 'gitlab.com' : 'github.com'
  const url = host === 'gitlab.com' ? TEAM_URLS.gitlab : TEAM_URLS.github
  const tool = host === 'gitlab.com' ? 'glab' : 'gh'
  const commands = [
    ...(signedIn(host) ? [] : [`${tool} auth login`]),
    ...(name ? [] : [otherName ? `git remote set-url ${otherName} ${url}` : `git remote add origin ${url}`]),
    `git push -u ${name ?? otherName ?? 'origin'} ${BRANCH}`,
  ]
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })
  if (!name) {
    if (otherUrl) return step(t.wrongUrl(otherUrl), t.wrongUrlHow(otherName), ['zone:commits'])
    return state.git.signedIn.size ? step(t.connect, t.connectHow, ['zone:commits']) : step(t.signIn, t.signInHow, ['zone:commits'])
  }
  const focus = [`branch:${BRANCH}`]
  if (!signedIn(host)) return step(t.needSignIn(tool, host), t.needSignInHow(tool), focus)
  const onServer = state.git.servers.get(serverKey(repo.remotes.get(name)!)!)?.get(BRANCH) === repo.branches.get(BRANCH)
  return step(onServer ? t.noUpstream : t.push, t.pushHow, focus)
}

export const l8: Level = {
  id: 8,
  set: 'rookie',
  chapter: 2,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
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
  step: (state) => inProject(state, launch(state)),
  chips: () => ['gh auth status', 'gh auth login', 'glab auth login', 'git remote -v', 'git remote add origin ', 'git push ', TEAM_URLS.github, TEAM_URLS.gitlab],
  realWorld: () => text.realWorld,
}
