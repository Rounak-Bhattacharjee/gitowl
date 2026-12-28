// Checks on a pull request: `gh pr checks` and `gh run view` on GitHub, `glab ci status` and `glab ci trace` on GitLab.
// The fake host runs one test per request, worked out from the hosted branch each time you ask, so a push re-runs it.
// Status, run view and log layout was compared with the gh v2.103.2 and glab source on 2026-12-19, not run live: see HANDOFF.md.
import { strings } from '../strings'
import type { Command, CommandContext, CommandResult } from './commands'
import { ancestors, checkAt, pullsOf, type CheckRule, type GitWorld, type PullRequest } from './git/model'
import { errors, isPull, isTarget, KINDS, lines, locate, parse, resolve, type Spec, type Target } from './pr'
import type { Line } from './types'
import { isNarrow, table } from './table'

/** One run of the test on one commit of a hosted branch. */
export type Run = { rule: CheckRule; passed: boolean; received: string | undefined; id: number; job: number; branch: string }

const NONE: Spec = { flags: {}, valued: {} }

/** A made-up number that grows with each push, so every run of a request has its own. */
const runNumber = (target: Target, pull: PullRequest, tip: string) => 9_100_000_000 + pull.number * 10_000 + ancestors(target.world, tip).size

/** The latest run of the request's check, or undefined when the repository has no check or the branch is gone. */
export function runOf(target: Target, pull: PullRequest): Run | undefined {
  const tip = target.branches.get(pull.head)
  const result = tip ? checkAt(target.world, target.key, tip) : undefined
  if (!tip || !result) return undefined
  const id = runNumber(target, pull, tip)
  return { ...result, id, job: id + 1, branch: pull.head }
}

/** The latest run for request `number` on a hosted repository, for levels that name the run in a hint. */
export function runFor(world: GitWorld, key: string, number: number): Run | undefined {
  const pull = pullsOf(world, key).find((each) => each.number === number)
  const branches = world.servers.get(key)
  return pull && branches ? runOf({ world, key, branches } as Target, pull) : undefined
}

/** The failing test's output, as a runner prints it. Kept flush left and short: the log is read in a terminal about 29 columns wide on a phone. */
const failure = (run: Run): string[] => [
  `FAIL  ${run.rule.file}`,
  `● ${run.rule.title}`,
  '',
  `${run.rule.file}:${run.rule.line}`,
  `expected: ${run.rule.expected}`,
  `received: ${run.received ?? '(no such line)'}`,
  '',
  'Tests: 1 failed, 1 passed, 2 total',
]

const pulled = (target: Target, id: number) => pullsOf(target.world, target.key).map((pull) => ({ pull, run: runOf(target, pull) })).find((each) => each.run?.id === id)

const runUrl = (target: Target, run: Run) => `https://github.com/${target.name}/actions/runs/${run.id}`

/** gh pr checks [<number> | <branch>] */
export function prChecks(context: CommandContext): CommandResult {
  const kind = KINDS.gh
  const parsed = parse(context.args.slice(2), NONE)
  if (parsed.failure) return errors(parsed.failure)
  const target = locate(context, kind)
  if (!isTarget(target)) return target
  const pull = resolve(target, kind, parsed.operands[0])
  if (!isPull(pull)) return pull
  const run = runOf(target, pull)
  if (!run) return errors(`no checks reported on the '${pull.head}' branch`)
  const url = `${runUrl(target, run)}/job/${run.job}`
  const head: Line[] = run.passed
    ? lines('All checks were successful', '0 cancelled, 0 failing, 1 successful, 0 skipped, and 0 pending checks')
    : lines('Some checks were not successful', '0 cancelled, 1 failing, 0 successful, 0 skipped, and 0 pending checks')
  const mark = run.passed ? '✓' : 'X'
  const elapsed = run.passed ? '9s' : '12s'
  // The description is empty for a GitHub Actions check. On a phone the header and that column stay out (owner 2026-12-28).
  const rows = isNarrow()
    ? table([[mark, run.rule.name, elapsed, url]], [1])
    : table([['', 'NAME', 'DESCRIPTION', 'ELAPSED', 'URL'], [mark, run.rule.name, '', elapsed, url]], [1])
  return { out: [...head, [''], ...rows] }
}

/** gh run view <id> [--log-failed] */
function runView(context: CommandContext): CommandResult {
  const kind = KINDS.gh
  const parsed = parse(context.args.slice(2), { flags: { '--log-failed': 'failed', '--log': 'log', '--web': 'web', '-w': 'web' }, valued: {} })
  if (parsed.failure) return errors(parsed.failure)
  const target = locate(context, kind)
  if (!isTarget(target)) return target
  const typed = parsed.operands[0]
  if (typed === undefined) return { errors: ['run or job ID required when not running interactively'], tips: [strings.simulator.runNeedsId] }
  const id = /^\d+$/.test(typed) ? Number(typed) : NaN
  const found = Number.isNaN(id) ? undefined : pulled(target, id)
  if (!found?.run) return errors(`HTTP 404: Not Found (https://api.github.com/repos/${target.name}/actions/runs/${typed})`)
  const { run } = found
  const link = runUrl(target, run)
  if (parsed.flags.has('web')) return { out: lines(`Opening ${link.replace('https://', '')} in your browser.`) }
  if (parsed.flags.has('failed') || parsed.flags.has('log')) {
    if (run.passed) return { tips: [strings.simulator.runPassed] }
    // Each line carries the job and the step, as the real log does.
    return { out: failure(run).map((line): Line => [`${run.rule.name}\tTest\t${line}`]).concat([[`${run.rule.name}\tTest\t##[error]Process completed with exit code 1.`]]) }
  }
  const mark = run.passed ? '✓' : 'X'
  const out: Line[] = lines(
    '',
    `${mark} ${run.branch} ${run.rule.name} · ${run.id}`,
    'Triggered via pull_request about 1 minute ago',
    '',
    'JOBS',
    `${mark} ${run.rule.name} in ${run.passed ? '9s' : '12s'} (ID ${run.job})`,
    '  ✓ Set up job',
    '  ✓ Check out the code',
    `  ${mark} Test`,
  )
  if (!run.passed) out.push(...lines('', 'ANNOTATIONS', 'X Process completed with exit code 1.', `${run.rule.name}: .github#7`, '', `To see what failed, try: gh run view ${run.id} --log-failed`))
  out.push(...lines(`View this run on GitHub: ${link}`))
  return { out }
}

/** The request for the branch you are on, or the one named with --branch. */
function ofBranch(target: Target, named: string | undefined): { pull: PullRequest } | CommandResult {
  const branch = named ?? ('branch' in target.repo.head ? target.repo.head.branch : undefined)
  const pull = pullsOf(target.world, target.key).filter((each) => each.head === branch).at(-1)
  return pull ? { pull } : errors(`no pipelines found for branch "${branch ?? 'HEAD'}"`)
}

/** glab ci status | glab ci trace [<job>] */
function ci(context: CommandContext): CommandResult {
  const kind = KINDS.glab
  const [, action, ...rest] = context.args
  if (action !== 'status' && action !== 'trace') {
    return action === undefined
      ? { out: lines('Work with GitLab CI/CD pipelines and jobs.', '', 'USAGE', '  glab ci <command> [flags]'), tips: [strings.simulator.checksScope('glab')] }
      : { errors: [`unknown command "${action}" for "glab ci"`], tips: [strings.simulator.checksScope('glab')] }
  }
  const parsed = parse(rest, { flags: {}, valued: { '--branch': 'branch', '-b': 'branch' } })
  if (parsed.failure) return errors(parsed.failure)
  const target = locate(context, kind)
  if (!isTarget(target)) return target
  const found = ofBranch(target, parsed.values.get('branch'))
  if (!('pull' in found)) return found
  const run = runOf(target, found.pull)
  if (!run) return errors(`no pipelines found for branch "${found.pull.head}"`)
  const state = run.passed ? 'success' : 'failed'
  if (action === 'status') {
    return { out: lines(`(${state}) • ${run.passed ? '00m 09s' : '00m 12s'}  ${run.rule.name}  ${run.rule.name}`, `Pipeline state: ${state}`) }
  }
  const typed = parsed.operands[0]
  if (typed === undefined) return { errors: ['no job specified'], tips: [strings.simulator.traceNeedsJob] }
  if (typed !== run.rule.name && typed !== String(run.job)) return errors(`404 Not Found: job "${typed}" was not found in pipeline #${run.id}`)
  if (run.passed) return { out: lines(`$ ${run.rule.name}`, 'Job succeeded'), tips: [strings.simulator.tracePassed] }
  return {
    out: lines(
      'Running with gitlab-runner 17.0.0 (c72a09b6)',
      '  on gitowl-runner abc12345',
      'Preparing the "docker" executor',
      'Getting source from Git repository',
      `$ ${run.rule.name}`,
      ...failure(run),
      `ERROR: Job failed: exit code 1`,
    ),
  }
}

const GITHUB_RUN = ['view']

/** gh run ... */
export const ghRun: Command = (context) => {
  const [, action] = context.args
  if (action === undefined || !GITHUB_RUN.includes(action)) {
    return action === undefined
      ? { out: lines('List, view, and watch recent workflow runs from GitHub Actions.', '', 'USAGE', '  gh run <command> [flags]'), tips: [strings.simulator.checksScope('gh')] }
      : { errors: [`unknown command "${action}" for "gh run"`], tips: [strings.simulator.checksScope('gh')] }
  }
  return runView(context)
}

export const glabCi: Command = ci
