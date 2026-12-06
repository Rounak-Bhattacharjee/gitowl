// Sign-in only, for the two hosts gitowl simulates: gh auth (GitHub CLI) and glab auth (GitLab CLI).
// Nothing real is asked for or sent: a made-up account, a fake code, and the usual answers picked for you.
import { strings } from '../strings'
import type { Command, CommandResult } from './commands'
import type { GitWorld } from './git/model'
import type { Line } from './types'

/** The made-up account every fake sign-in uses. */
export const GH_USER = 'you-at-juniper'
/** A fake one-time code, shaped like GitHub's. */
export const GH_CODE = '7C4F-2B9A'
export const GH_LOGGED_OUT = 'You are not logged into any GitHub hosts. To log in, run: gh auth login'

const lines = (...text: string[]): Line[] => text.map((line) => [line])
const errors = (...text: string[]): CommandResult => ({ errors: text })

function signIn(git: GitWorld, host: string, on: boolean): GitWorld {
  const signedIn = new Set(git.signedIn)
  if (on) signedIn.add(host)
  else signedIn.delete(host)
  return { ...git, signedIn }
}

type Tool = {
  name: 'gh' | 'glab'
  host: string
  usage: string
  loggedOut: string[]
  loggedIn: string[]
  login: string[]
  logout: string[]
  notLoggedIn: string
}

const TOOLS: Record<'gh' | 'glab', Tool> = {
  gh: {
    name: 'gh',
    host: 'github.com',
    usage: 'Work seamlessly with GitHub from the command line.',
    loggedOut: [GH_LOGGED_OUT],
    loggedIn: [
      'github.com',
      `  ✓ Logged in to github.com account ${GH_USER} (keyring)`,
      '  - Active account: true',
      '  - Git operations protocol: https',
      '  - Token: gho_************************************',
      "  - Token scopes: 'gist', 'read:org', 'repo', 'workflow'",
    ],
    login: [
      '? Where do you use GitHub? GitHub.com',
      '? What is your preferred protocol for Git operations on this host? HTTPS',
      '? Authenticate Git with your GitHub credentials? Yes',
      '? How would you like to authenticate GitHub CLI? Login with a web browser',
      '',
      `! First copy your one-time code: ${GH_CODE}`,
      'Press Enter to open https://github.com/login/device in your browser...',
      '✓ Authentication complete.',
      '- gh config set -h github.com git_protocol https',
      '✓ Configured git protocol',
      `✓ Logged in as ${GH_USER}`,
    ],
    logout: [`✓ Logged out of github.com account ${GH_USER}`],
    notLoggedIn: 'not logged in to any hosts',
  },
  glab: {
    name: 'glab',
    host: 'gitlab.com',
    usage: 'GLab is an open source GitLab CLI tool.',
    loggedOut: ['gitlab.com', '  x gitlab.com: not logged in. To log in, run: glab auth login'],
    loggedIn: ['gitlab.com', `  ✓ Logged in to gitlab.com as ${GH_USER}`, '  ✓ Git operations for gitlab.com configured to use https protocol.'],
    login: [
      '? What GitLab instance do you want to sign in to? gitlab.com',
      '? How would you like to sign in? Web',
      '? What are the default Git and API protocols to use? https',
      '? Authenticate Git with your GitLab credentials? Yes',
      '',
      'Opening gitlab.com in your browser...',
      `✓ Logged in to gitlab.com as ${GH_USER}`,
    ],
    logout: [`✓ Logged out of gitlab.com as ${GH_USER}`],
    notLoggedIn: 'not logged in to gitlab.com',
  },
}

function auth(tool: Tool): Command {
  return (context) => {
    const [group, action, ...rest] = context.args
    const scope = strings.simulator.authScope(tool.name)
    if (group === undefined || group === '--help' || group === 'help') return { out: lines(tool.usage, '', 'USAGE', `  ${tool.name} <command> <subcommand> [flags]`), tips: [scope] }
    if (group !== 'auth') return errors(`unknown command "${group}" for "${tool.name}"`, '', scope)
    if (rest.some((arg) => arg.startsWith('--with-token') || arg.startsWith('--token') || arg === '-t')) return errors(strings.simulator.authNoToken(tool.name))
    const { git } = context
    const signedIn = git.signedIn.has(tool.host)
    if (action === 'status') return signedIn ? { out: lines(...tool.loggedIn) } : errors(...tool.loggedOut)
    if (action === 'login') return { out: lines(...tool.login), tips: [strings.simulator.authLogin(tool.name)], git: signIn(git, tool.host, true) }
    if (action === 'logout') return signedIn ? { out: lines(...tool.logout), git: signIn(git, tool.host, false) } : errors(tool.notLoggedIn)
    return errors(action === undefined ? `usage: ${tool.name} auth <command>` : `unknown command "${action}" for "${tool.name} auth"`, '', scope)
  }
}

export const gh = auth(TOOLS.gh)
export const glab = auth(TOOLS.glab)
