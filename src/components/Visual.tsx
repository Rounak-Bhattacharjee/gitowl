import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { FileChip, LogEntry, RepoView, TreeNode, View } from '../stage'
import { strings } from '../strings'
import { Graph } from './Graph'
import { Icon } from './Icon'
import { Tabs } from './Tabs'

type Repo = Extract<RepoView, { kind: 'repo' }>

const text = strings.visual
const NOTHING: readonly string[] = []

/** A line of words with one command in the middle, from the strings file. */
const WithCommand = ({ parts: [before, command, after] }: { parts: readonly string[] }) => (
  <>
    {before}
    <code>{command}</code>
    {after}
  </>
)

const fileTone = (path: string) => `ext-${path.slice(path.lastIndexOf('.') + 1)}`

type Toggles = { shown: (node: TreeNode) => boolean; flip: (node: TreeNode) => void }

function Node({ node, root, focus, fresh, toggles }: { node: TreeNode; root?: string; focus: readonly string[]; fresh: ReadonlySet<string>; toggles: Toggles }) {
  const lit = focus.includes(node.path)
  const classes = ['row', node.dir && 'is-dir', node.here && 'is-here', lit && 'is-focus', fresh.has(node.path) && 'is-fresh'].filter(Boolean).join(' ')
  const open = node.dir && toggles.shown(node)
  const hasGit = node.path === root && open
  const inside = (
    <>
      <Icon name={node.dir ? 'folder' : 'file'} />
      <span className="row-name">{node.dir && !open ? `${node.name}/` : node.name}</span>
      <span className="tags">
        {fresh.has(node.path) && <span className="tag tag-fresh">{text.fresh}</span>}
        {node.here && <span className="tag tag-here">{text.here}</span>}
        {node.state && <span className={`tag tag-${node.state}`}>{text.states[node.state]}</span>}
      </span>
      {lit && <span className="sr-only">{text.focused}</span>}
    </>
  )
  return (
    <li>
      {/* A folder is a button: a tap shows or hides what is inside. Looking never changes anything. */}
      {node.dir && node.children.length > 0 ? (
        <button type="button" className={classes} aria-expanded={open} onClick={() => toggles.flip(node)}>
          {inside}
          <span className="row-chevron" aria-hidden="true">
            <Icon name="down" />
          </span>
        </button>
      ) : (
        <span className={classes}>{inside}</span>
      )}
      {open && (node.children.length > 0 || hasGit) && (
        <ul>
          {node.children.map((child) => (
            <Node key={child.path} node={child} root={root} focus={focus} fresh={fresh} toggles={toggles} />
          ))}
          {hasGit && (
            <li>
              <span className="row is-dir is-hidden-folder">
                <Icon name="folder" />
                <span className="row-name">.git</span>
                <span className="tags">
                  <span className="tag">{text.hidden}</span>
                </span>
              </span>
            </li>
          )}
        </ul>
      )}
    </li>
  )
}

const hereIn = (node: TreeNode): string | undefined => (node.here ? node.path : node.children.map(hereIn).find(Boolean))

function Folder({ view, focus, fresh }: { view: RepoView; focus: readonly string[]; fresh: ReadonlySet<string> }) {
  // What the player opened or closed by hand. It lasts until the terminal moves or the hint points elsewhere, so a folder closed earlier never hides where you stand or what is lit.
  const here = hereIn(view.tree)
  const at = `${here} ${focus.join()}`
  const [hand, setHand] = useState<{ at?: string; open: Record<string, boolean> }>({ open: {} })
  const open = hand.at === at ? hand.open : {}
  const toggles: Toggles = {
    // A folder holding something lit starts open.
    shown: (node) => open[node.path] ?? (node.open || focus.some((path) => path.startsWith(`${node.path}/`))),
    flip: (node) => setHand({ at, open: { ...open, [node.path]: !toggles.shown(node) } }),
  }
  return (
    <>
      <ul className="tree" role="list">
        <Node node={view.tree} root={view.kind === 'repo' ? view.root : undefined} focus={focus} fresh={fresh} toggles={toggles} />
      </ul>
      {view.kind === 'repo' && (
        <p className="legend">
          {(['conflict', 'changed', 'staged', 'saved'] as const).filter((state) => state !== 'conflict' || view.working.some((file) => file.kind === 'conflict')).map((state) => (
            <span key={state}>
              <span className={`tag tag-${state}`}>{text.states[state]}</span>
              {text.legend[state]}
            </span>
          ))}
        </p>
      )}
    </>
  )
}

function Files({ files, ignored = NOTHING, fresh, empty }: { files: readonly FileChip[]; ignored?: readonly string[]; fresh: (path: string) => boolean; empty: ReactNode }) {
  if (!files.length && !ignored.length) return <p className="empty">{empty}</p>
  return (
    <ul className="files">
      {files.map((file) => (
        <li key={file.path} className={['file', fresh(file.path) && 'is-fresh', file.kind === 'conflict' && 'is-conflict'].filter(Boolean).join(' ')}>
          <Icon name="file" className={fileTone(file.path)} />
          <span className="file-name">{file.path}</span>
          <span className="file-kind">{strings.repo.kinds[file.kind]}</span>
        </li>
      ))}
      {ignored.map((path) => (
        <li key={path} className="file is-ignored">
          <Icon name="file" />
          <span className="file-name">{path}</span>
          <span className="file-kind">{text.states.ignored}</span>
        </li>
      ))}
    </ul>
  )
}

function Zone({ id, title, aside, focus, children }: { id: string; title: string; aside: string; focus: readonly string[]; children: ReactNode }) {
  const lit = focus.includes(`zone:${id}`)
  return (
    <section className={`zone zone-${id}${lit ? ' is-focus' : ''}`} aria-labelledby={`zone-${id}`}>
      <div className="zone-head">
        <h3 id={`zone-${id}`}>
          {title}
          {lit && <span className="sr-only"> {text.focused}</span>}
        </h3>
        <small>{aside}</small>
      </div>
      {children}
    </section>
  )
}

/** The command that moves files from one zone to the next. Lit when it is the likely next move. */
const Arrow = ({ command, next }: { command: string; next: boolean }) => (
  <p className={next ? 'arrow is-next' : 'arrow'} aria-hidden="true">
    <Icon name="arrow" />
    {command}
  </p>
)

const REF_CLASS = { head: 'ref is-head', branch: 'ref', remote: 'ref is-remote', tag: 'ref is-tag' }

function Commit({ commit, incoming }: { commit: LogEntry; incoming?: boolean }) {
  return (
    <li className={incoming ? 'commit is-incoming' : 'commit'}>
      <i aria-hidden="true" />
      <span className="commit-subject">{commit.subject}</span>
      <code className="commit-id">{commit.id}</code>
      {(commit.who || commit.refs.length > 0) && (
        <span className="ref-line">
          {commit.who}
          {commit.refs.map((ref) => (
            <span key={ref.name} className={REF_CLASS[ref.kind]}>
              {ref.name}
            </span>
          ))}
        </span>
      )}
    </li>
  )
}

function Zones({ view, focus, fresh }: { view: Repo; focus: readonly string[]; fresh: ReadonlySet<string> }) {
  const changed = view.working.filter((file) => file.kind !== 'clean')
  const staged = view.staged.length
  return (
    <>
      <Zone id="working" title={text.working} aside={text.changedCount(changed.length)} focus={focus}>
        <Files files={changed} ignored={view.ignored} fresh={(path) => fresh.has(`${view.root}/${path}`)} empty={text.nothingChanged} />
      </Zone>
      <Arrow command="git add" next={!staged && changed.length > 0} />
      <Zone id="staging" title={text.staging} aside={text.readyCount(staged)} focus={focus}>
        <Files files={view.staged} fresh={() => false} empty={<WithCommand parts={text.stagingEmpty} />} />
      </Zone>
      <Arrow command="git commit" next={staged > 0} />
      <Zone id="commits" title={text.commits} aside={text.onBranch(view.head)} focus={focus}>
        {view.incoming.length > 0 && (
          <>
            <div className="incoming">
              <h4>{text.incoming(view.remotes.find((remote) => view.incoming[0].refs.some((ref) => ref.name === remote.name))?.name ?? 'origin')}</h4>
              <ol className="commits">
                {view.incoming.map((commit) => (
                  <Commit key={commit.id} commit={commit} incoming />
                ))}
              </ol>
            </div>
            <Arrow command="git pull" next={false} />
          </>
        )}
        <ol className="commits">
          {(staged > 0 || !view.log.length) && (
            <li className="commit is-slot">
              <i aria-hidden="true" />
              <span className="commit-subject">{text.nextCommit}</span>
              <span className="commit-id">{text.filesReady(staged)}</span>
            </li>
          )}
          {view.log.map((commit) => (
            <Commit key={commit.id} commit={commit} />
          ))}
        </ol>
        {view.older > 0 && <p className="older">{text.older(view.older)}</p>}
      </Zone>
    </>
  )
}

type Props = {
  view: RepoView
  summary: string
  selected: View
  onSelect: (view: View) => void
  /** What the hint points at: paths, "zone:..." or "branch:...". */
  focus?: readonly string[]
  /** The picture is on screen; on a phone it is a sheet that opens. */
  shown?: boolean
  fresh: readonly string[]
  /** The last command's name, and what it changed. */
  ran?: string
  changed: readonly string[]
}

/** Scrolls until the end of what is lit can be seen, but never past its start. Nothing moves if it all fits. */
function showLit(view: HTMLElement) {
  const lit = [...view.querySelectorAll('.is-focus')].map((each) => each.getBoundingClientRect())
  if (!lit.length) return
  const edge = view.getBoundingClientRect().top - view.scrollTop
  const start = Math.min(...lit.map((box) => box.top)) - edge
  const end = Math.max(...lit.map((box) => box.bottom)) - edge
  if (start >= view.scrollTop && end <= view.scrollTop + view.clientHeight) return
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  view.scrollTo({ top: Math.max(0, Math.min(start, end - view.clientHeight)), behavior: calm ? 'auto' : 'smooth' })
}

/** A live picture of the folders and the repository, beside the terminal. */
export function Visual({ view, summary, selected, onSelect, focus = NOTHING, shown = true, fresh, ran, changed }: Props) {
  const freshSet = new Set(fresh)
  // What a hint lights up is brought into view: in a low window it could sit below the edge.
  const panel = useRef<HTMLDivElement>(null)
  const target = focus.join()
  useEffect(() => {
    if (target && shown && panel.current) showLit(panel.current)
  }, [target, shown, selected])
  // Inside a repository, paths read from its folder, and every change ends as a sentence.
  const said = changed
    .map((line) => (view.kind === 'repo' ? line.replaceAll(`${view.path}/`, '').replaceAll(`${view.path}\\`, '') : line))
    .map((line) => (/\.”?$/.test(line) ? line : `${line}.`))
    .join(' ')
  const tabs = (['repo', 'folder', 'graph'] as const).map((id) => ({ id, text: text.tabs[id], icon: id }))
  return (
    <section className="visual" aria-labelledby="visual-heading">
      <h2 id="visual-heading" className="sr-only">
        {text.heading}
      </h2>
      <div className="visual-bar">
        <Tabs label={text.tabsLabel} tabs={tabs} selected={selected} prefix="view" onSelect={onSelect} />
      </div>
      {/* Focusable, so keyboard players can scroll a long picture. */}
      <div ref={panel} id="view-panel" className="view" role="tabpanel" aria-labelledby={`view-${selected}`} tabIndex={0}>
        {selected === 'folder' ? (
          <Folder view={view} focus={focus} fresh={freshSet} />
        ) : view.kind !== 'repo' ? (
          <p className="empty is-alone">{selected === 'repo' ? text.notRepo : text.notRepoGraph}</p>
        ) : selected === 'repo' ? (
          <Zones view={view} focus={focus} fresh={freshSet} />
        ) : view.commits.length ? (
          <>
            <Graph view={view} focus={focus} label={summary} />
            <p className="graph-note">{text.graphNote(view.head)}</p>
          </>
        ) : (
          <p className="empty is-alone">{text.noGraph}</p>
        )}
      </div>
      <p className="changed" aria-live="polite">
        <i aria-hidden="true" />
        <span>
          <b>{text.lastChange}</b>{' '}
          {!ran ? (
            text.nothingYet
          ) : changed.length ? (
            <>
              {text.from} <code>{ran}</code>: {said}
            </>
          ) : (
            <>
              <code>{ran}</code> {text.noEffect}
            </>
          )}
        </span>
        {/* Down here, so the tabs above keep the same size on every level. */}
        {view.kind === 'repo' && (
          <span className="branch" title={text.branch(view.head)}>
            <Icon name="branch" />
            <span className="sr-only">{text.branch(view.head)}</span>
            <span aria-hidden="true">{view.head}</span>
          </span>
        )}
      </p>
    </section>
  )
}
