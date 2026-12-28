import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './fs'
import { gitCommands } from './git'
import { createWorld, releasesOf, serverKey, serverTagsOf, teammatePush } from './git/model'
import { createShell, execute, lineText, type ShellState } from './shell'

const HUB = 'https://github.com/juniper-studio/juniper-bakery.git'
const LAB = 'https://gitlab.com/juniper-studio/juniper-bakery.git'

function run(state: ShellState, ...typed: string[]) {
  let text: string[] = []
  for (const line of typed) {
    const result = execute(state, line, gitCommands)
    state = result.state
    text = result.output.map(lineText)
  }
  return { state, text, all: text.join('\n') }
}

/** A clone with a stable commit, then one that is not released yet. */
function start(url = HUB) {
  let world = createWorld([url])
  world = teammatePush(world, url, 'main', 'Add the menu', { 'menu.html': '<p>Latte $4.50</p>\n' })
  let state = createShell('gitbash', createFs({}), HOME, world)
  state = run(state, 'mkdir projects', 'cd projects', `git clone ${url}`, 'cd juniper-bakery').state
  state = run(state, "echo '<p>Soup $6</p>' >> menu.html", 'git commit -am "Start the soup page"', 'git push').state
  return state
}
const stable = (state: ShellState) => run(state, 'git log --oneline').all.split('\n').at(-1)!.split(' ')[0]

describe('git tag', () => {
  it('makes a lightweight tag on HEAD, lists it, shows it in the log', () => {
    const state = start()
    expect(run(state, 'git tag').text).toEqual([])
    const made = run(state, 'git tag v1.0.0')
    expect(made.text).toEqual([])
    expect(run(made.state, 'git tag').text).toEqual(['v1.0.0'])
    expect(run(made.state, 'git log --oneline').text[0]).toMatch(/\(HEAD -> main, tag: v1\.0\.0, origin\/main\)/)
  })

  it('tags an older commit when you name it, annotated with -a -m or just -m', () => {
    const state = start()
    const old = stable(state)
    const a = run(state, `git tag -a v1.0.0 -m "First stable menu" ${old}`)
    expect(a.state.fs).toBeDefined()
    expect(run(a.state, 'git log --oneline').text.at(-1)).toContain('tag: v1.0.0')
    expect(run(a.state, 'git log --oneline').text[0]).not.toContain('tag:')
    const m = run(state, `git tag -m "x" v2 ${old}`)
    expect(run(m.state, 'git show v2').text[0]).toBe('tag v2')
  })

  it('shows an annotated tag with its message, then the commit and what changed', () => {
    const state = run(start(), 'git tag -a v1.0.0 -m "First stable menu"').state
    const text = run(state, 'git show v1.0.0').all
    expect(text).toContain('tag v1.0.0')
    expect(text).toContain('First stable menu')
    expect(text).toContain('Start the soup page')
    expect(text).toContain('+<p>Soup $6</p>')
    expect(run(run(start(), 'git tag light').state, 'git show light').text[0]).toMatch(/^commit /)
  })

  it('refuses a name that exists, moves it with -f, deletes it with -d', () => {
    let state = run(start(), 'git tag v1').state
    expect(run(state, 'git tag v1').all).toBe("fatal: tag 'v1' already exists")
    const old = stable(state)
    const moved = run(state, `git tag -f v1 ${old}`)
    expect(moved.all).toMatch(/^Updated tag 'v1' \(was [0-9a-f]{7}\)$/)
    state = run(moved.state, 'git tag -d v1').state
    expect(run(state, 'git tag').text).toEqual([])
    expect(run(state, 'git tag -d v1').all).toBe("error: tag 'v1' not found.")
  })

  it('stops where real git would open an editor, and for bad input', () => {
    const state = start()
    expect(run(state, 'git tag -a v1').all).toContain('git tag -a v1.0.0 -m')
    expect(run(state, 'git tag v1 nowhere').all).toBe("fatal: Failed to resolve 'nowhere' as a valid ref.")
    expect(run(state, 'git tag "bad name"').all).toContain('not a valid tag name')
    expect(run(state, 'git tag -l "v1.*"').text).toEqual([])
    const some = run(state, 'git tag v1.0').state
    expect(run(run(run(some, 'git tag v1.1').state, 'git tag v2.0').state, 'git tag -l "v1.*"').text).toEqual(['v1.0', 'v1.1'])
  })

  it('reaches a tagged commit by name in other commands', () => {
    const state = run(start(), 'git tag v1').state
    expect(run(state, 'git diff v1 v1').text).toEqual([])
    expect(run(state, 'git log --oneline v1').text.length).toBe(2)
  })
})

describe('pushing tags', () => {
  const key = serverKey(HUB)!

  it('git push origin <tag> sends one tag, and says it is new', () => {
    const state = run(start(), 'git tag -a v1.0.0 -m "First stable menu"').state
    const pushed = run(state, 'git push origin v1.0.0')
    expect(pushed.all).toContain(' * [new tag]         v1.0.0 -> v1.0.0')
    expect(serverTagsOf(pushed.state.git, key).get('v1.0.0')).toMatchObject({ message: 'First stable menu' })
    expect(run(pushed.state, 'git push origin v1.0.0').all).toBe('Everything up-to-date')
  })

  it('git push --tags sends every tag; plain git push sends none', () => {
    let state = run(start(), 'git tag a', 'git tag b').state
    expect(serverTagsOf(run(state, 'git push').state.git, key).size).toBe(0)
    state = run(state, 'git push origin --tags').state
    expect([...serverTagsOf(state.git, key).keys()]).toEqual(['a', 'b'])
  })

  it('refuses to move a tag that is already on the host, unless forced', () => {
    let state = run(start(), 'git tag v1', 'git push origin v1').state
    const old = stable(state)
    state = run(state, `git tag -f v1 ${old}`).state
    const rejected = run(state, 'git push origin v1')
    expect(rejected.all).toContain('! [rejected]        v1 -> v1 (already exists)')
    expect(rejected.all).toContain('hint: Updates were rejected because the tag already exists in the remote.')
    expect(serverTagsOf(rejected.state.git, key).get('v1')!.target.startsWith(old)).toBe(false)
    const forced = run(state, 'git push --force origin v1')
    expect(forced.all).toContain('(forced update)')
    expect(serverTagsOf(forced.state.git, key).get('v1')!.target.startsWith(old)).toBe(true)
  })

  it('removes a tag from the host with git push --delete', () => {
    let state = run(start(), 'git tag v1', 'git push origin v1').state
    const gone = run(state, 'git push origin --delete v1')
    expect(gone.all).toContain(' - [deleted]         v1')
    expect(serverTagsOf(gone.state.git, key).size).toBe(0)
    state = gone.state
    expect(run(state, 'git tag').text).toEqual(['v1'])
  })
})

describe('gh release and glab release', () => {
  const key = serverKey(HUB)!

  it('publishes a release for a tag you pushed, on the commit you tagged', () => {
    const old = stable(start())
    let state = run(start(), `git tag -a v1.0.0 -m "First stable menu" ${old}`, 'git push origin v1.0.0').state
    const made = run(state, 'gh release create v1.0.0 --notes "First stable menu"')
    expect(made.text).toEqual(['https://github.com/juniper-studio/juniper-bakery/releases/tag/v1.0.0'])
    expect(releasesOf(made.state.git, key)[0]).toEqual({ tag: 'v1.0.0', title: 'v1.0.0', notes: 'First stable menu' })
    expect(serverTagsOf(made.state.git, key).get('v1.0.0')!.message).toBe('First stable menu')
    expect(run(made.state, 'gh release list').all).toMatch(/v1\.0\.0 +Latest +v1\.0\.0/)
    expect(run(made.state, 'gh release view v1.0.0').all).toContain('First stable menu')
    state = made.state
    expect(run(state, 'gh release create v1.0.0 --notes "again"').all).toBe('a release with the same tag name already exists: v1.0.0')
  })

  it('the trap: no tag on the host yet, so the release makes a plain one on the newest commit', () => {
    const state = start()
    const old = stable(state)
    const made = run(run(state, `git tag -a v1.0.0 -m "First stable menu" ${old}`).state, 'gh release create v1.0.0 --notes "First"')
    const tag = serverTagsOf(made.state.git, key).get('v1.0.0')!
    expect(tag.message).toBeUndefined()
    expect(tag.target).toBe(made.state.git.servers.get(key)!.get('main'))
    expect(made.all).toContain('git push origin v1.0.0')
  })

  it('the way back from the trap: delete the release and its tag on the host, then tag the right commit and push', () => {
    const state = start()
    const old = stable(state)
    let made = run(run(state, `git tag -a v1.0.0 -m "First" ${old}`).state, 'gh release create v1.0.0 --notes "First"').state
    expect(run(made, 'gh release delete v1.0.0').all).toContain('--yes')
    expect(releasesOf(made.git, key)).toHaveLength(1)
    const gone = run(made, 'gh release delete v1.0.0 --yes --cleanup-tag')
    expect(gone.text).toEqual(['✓ Deleted release and tag v1.0.0'])
    made = gone.state
    expect(releasesOf(made.git, key)).toHaveLength(0)
    expect(serverTagsOf(made.git, key).size).toBe(0)
    const again = run(made, 'git push origin v1.0.0', 'gh release create v1.0.0 --notes "First"')
    expect(serverTagsOf(again.state.git, key).get('v1.0.0')!.message).toBe('First')
    expect(run(made, 'gh release delete v9 --yes').all).toContain('release not found')
    expect(run(start(LAB), 'glab release delete v1 --yes').all).toContain('not found')
  })

  it('--verify-tag refuses to make the tag', () => {
    expect(run(start(), 'gh release create v1 --notes "x" --verify-tag').all).toContain('aborting due to --verify-tag')
  })

  it('GitHub can write the notes: a simplified list of the commits since the last tag', () => {
    let state = run(start(), 'git tag -a v1.0.0 -m "First" HEAD~1', 'git push origin v1.0.0').state
    state = run(state, 'gh release create v1.0.0 --generate-notes').state
    const notes = releasesOf(state.git, key)[0].notes
    expect(notes).toContain("## What's Changed")
    expect(notes).toContain('* Add the menu by @')
    expect(notes).not.toContain('Start the soup page')
    expect(run(start(), 'gh release create v1 --generate-notes').all).toContain('simplified')
  })

  it('asks for notes, because gitowl cannot ask; refuses placeholders and unknown flags', () => {
    const state = start()
    expect(run(state, 'gh release create v1').all).toContain('--notes "..."')
    expect(run(state, 'gh release create v1 --notes "<notes>"').all).toContain('placeholder')
    expect(run(state, 'gh release create v1 --notes "x" --wat').all).toContain('unknown flag: --wat')
    expect(run(state, 'gh release create').all).toContain('tag required')
    expect(run(state, 'gh release upload v1').all).toContain('unknown command')
  })

  it('GitLab: --notes only, glab words', () => {
    const state = start(LAB)
    const lab = serverKey(LAB)!
    const made = run(state, 'glab release create v1.0.0 --notes "First stable menu"')
    expect(made.text.slice(0, 3)).toEqual(['• Validating tag v1.0.0', '• Creating or updating release repo=juniper-studio/juniper-bakery tag=v1.0.0', '✓ Release succeeded after 0.62 seconds.'])
    expect(releasesOf(made.state.git, lab)).toHaveLength(1)
    expect(run(state, 'glab release create v1 --generate-notes').all).toContain('glab has no --generate-notes')
    expect(run(state, 'glab release create v1').all).toContain('--notes "..."')
    expect(run(made.state, 'glab release list').all).toMatch(/v1\.0\.0 {2}v1\.0\.0/)
  })

  it('GitLab: creating a release that is there updates it, and the tag stays where it is', () => {
    const lab = serverKey(LAB)!
    const first = run(start(LAB), `git tag -a v1.0.0 -m "Launch" ${stable(start(LAB))}`, 'git push origin v1.0.0', 'glab release create v1.0.0 --name "Launch day" --notes ""').state
    const tag = serverTagsOf(first.git, lab).get('v1.0.0')
    const again = run(first, 'glab release create v1.0.0 --notes "The order page" --ref main')
    expect(again.text).toContain('✓ Release updated\turl=https://gitlab.com/juniper-studio/juniper-bakery/-/releases/v1.0.0')
    expect(releasesOf(again.state.git, lab)).toEqual([{ tag: 'v1.0.0', title: 'Launch day', notes: 'The order page' }])
    expect(serverTagsOf(again.state.git, lab).get('v1.0.0')).toEqual(tag)
  })

  it('the wrong tool for the host says so', () => {
    expect(run(start(LAB), 'gh release create v1 --notes "x"').all).toContain('GitHub')
    expect(run(start(), 'glab release create v1 --notes "x"').all).toContain('GitLab')
  })
})
