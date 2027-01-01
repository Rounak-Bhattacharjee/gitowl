import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clearSaved, fresh, STORAGE_KEY, type Progress } from '../progress'
import { NAMED_ART, type ArtName } from '../pixelArt'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { useResult } from './FloatingNote'
import { REPO_URL } from './Header'
import { Icon } from './Icon'
import { ThickPiece } from './Piece'

const text = strings.privacy
export const PRIVACY_ROUTE = '#/privacy'

/** One row, as on Quick answers: a coloured card with its picture that opens to its words. One row is open at a time. */
function Block({ id, heading, tone, picture, open, onToggle, children }: { id: string; heading: string; tone: string; picture: ArtName; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li className={open ? 'faq-item is-open' : 'faq-item'} data-tone={tone}>
      <h2 className="pv-h2">
        <button type="button" className="faq-q" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
          <ThickPiece rows={NAMED_ART[picture]} className="faq-piece" />
          <span>{heading}</span>
          <Icon name="down" className="faq-chevron" />
        </button>
      </h2>
      <div id={`${id}-body`} className="faq-a pv-copy" hidden={!open}>{children}</div>
    </li>
  )
}

const escapeForPattern = (phrase: string) => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const stressPattern = new RegExp(`(${text.stress.map(escapeForPattern).join('|')})`)

/** Puts the key phrases of a sentence in bold. Plain text in, text nodes and <strong> out: nothing is ever read as markup. */
function Marked({ children }: { children: string }) {
  return <>{children.split(stressPattern).map((part, at) => (at % 2 ? <strong key={at}>{part}</strong> : part))}</>
}

function Outside({ href, label, note }: { href: string; label: string; note: string }) {
  return (
    <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
      {label}
      <span className="sr-only">{note}</span>
      <Icon name="external" />
    </a>
  )
}

type Props = {
  setProgress: (change: (old: Progress) => Progress) => void
  /** The level kept running behind this page holds old progress, so the app lets it go. */
  onCleared: () => void
}

/** Privacy and terms: every sentence here is true of the code (see src/privacy.test.tsx). */
export function Privacy({ setProgress, onCleared }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const clearButton = useRef<HTMLButtonElement>(null)
  const [asking, setAsking] = useState(false)
  const clearBox = useRef<HTMLElement>(null)
  const { say, line, float } = useResult(clearBox)
  const [openId, setOpenId] = useState<string | undefined>('pv-device')
  const row = (id: string, tone: string, picture: ArtName) => ({ id, tone, picture, open: openId === id, onToggle: () => setOpenId(openId === id ? undefined : id) })

  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const cancel = () => {
    setAsking(false)
    queueMicrotask(() => clearButton.current?.focus())
  }
  const clear = () => {
    // Out of storage first, then the screen: the saved item is gone even if the page is closed right now.
    clearSaved()
    onCleared()
    setProgress(() => fresh())
    setAsking(false)
    say(text.clear.done)
    queueMicrotask(() => heading.current?.focus({ preventScroll: true }))
  }

  return (
    <>
      <section className="lb-head" aria-labelledby="pv-title">
        <div className="path-head">
          <h1 id="pv-title" className="home-h2" ref={heading} tabIndex={-1}>{text.title}</h1>
          <span className="set-tag">{text.updated}</span>
        </div>
        <p className="home-lead"><Marked>{text.lead}</Marked></p>
      </section>

      <p className="pv-group" id="pv-g-data">{text.groups.data}</p>
      <ul className="pv-list" aria-labelledby="pv-g-data">
        <Block {...row('pv-device', 'gold', 'lock')} heading={text.onDevice.heading}>
          {/* One whole message; the key is picked out in code type so it can be read and copied exactly. */}
          <p>{text.onDevice.intro.split(STORAGE_KEY).flatMap((part, at) => (at ? [<code key={at}>{STORAGE_KEY}</code>, part] : [part]))}</p>
          <ul>
            {text.onDevice.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p><Marked>{text.onDevice.after}</Marked></p>
        </Block>
        <Block {...row('pv-leaves', 'blue', 'send')} heading={text.leaves.heading}>
          <p><Marked>{text.leaves.body}</Marked></p>
          <p><Marked>{text.leaves.pins}</Marked></p>
        </Block>
        <Block {...row('pv-feedback', 'green', 'megaphone')} heading={text.feedback.heading}>
          <p><Marked>{text.feedback.body}</Marked></p>
        </Block>
        <Block {...row('pv-host', 'pink', 'server')} heading={text.host.heading}>
          <p><Marked>{text.host.body}</Marked></p>
        </Block>
      </ul>

      <section className="lb-safe pv-clear" aria-labelledby="pv-clear" ref={clearBox}>
        {/* Plain paper between the coloured rows: they are for reading, this one does something. Only its picture has a colour. */}
        <span className="pv-clear-art" data-tone="pink" aria-hidden="true"><ThickPiece rows={NAMED_ART.bin} className="clear-piece" /></span>
        <div className="lb-safe-copy">
          <h2 id="pv-clear" className="lb-h2">{text.clear.heading}</h2>
          <p><Marked>{text.clear.body}</Marked></p>
        </div>
        <div className="lb-safe-actions">
          <button type="button" className="sticker-btn" ref={clearButton} onClick={() => setAsking(true)} aria-haspopup="dialog">{text.clear.button}</button>
          {line}
        </div>
        {float}
        {asking && (
          <Dialog label={text.clear.title} closeLabel={text.clear.close} onClose={cancel} className="card is-ask">
            <h2>{text.clear.title}</h2>
            <p>{text.clear.ask}</p>
            <div className="card-actions lb-confirm">
              <button type="button" className="sticker-btn is-primary" data-autofocus onClick={cancel}>{text.clear.no}</button>
              <button type="button" className="sticker-btn" onClick={clear}>{text.clear.yes}</button>
            </div>
          </Dialog>
        )}
      </section>

      <p className="pv-group" id="pv-g-terms">{text.groups.terms}</p>
      <ul className="pv-list pv-terms" aria-labelledby="pv-g-terms">
        <Block {...row('pv-practice', 'gold', 'gamepad')} heading={text.practice.heading}>
          <p><Marked>{text.practice.body}</Marked></p>
        </Block>
        <Block {...row('pv-risk', 'blue', 'warning')} heading={text.risk.heading}>
          <p><Marked>{text.risk.body}</Marked></p>
        </Block>
        <Block {...row('pv-who', 'green', 'people')} heading={text.who.heading}>
          <p><Marked>{text.who.body}</Marked></p>
        </Block>
        <Block {...row('pv-affiliation', 'pink', 'flag')} heading={text.affiliation.heading}>
          <p><Marked>{text.affiliation.body}</Marked></p>
        </Block>
        <Block {...row('pv-licence', 'teal', 'certificate')} heading={text.licence.heading}>
          <p><Marked>{text.licence.body}</Marked></p>
          <p className="pv-links">
            <Outside href="/THIRD-PARTY-NOTICES.txt" label={text.licence.notices} note={text.newTab} />
            <Outside href={`${REPO_URL}/tree/main/public/licenses`} label={text.licence.fonts} note={text.newTab} />
            <Outside href={`${REPO_URL}/blob/main/LICENSE`} label={text.licence.source} note={text.newTab} />
          </p>
        </Block>
        <Block {...row('pv-contact', 'violet', 'envelope')} heading={text.contact.heading}>
          <p><Marked>{text.contact.body}</Marked></p>
          <p className="pv-links">
            <Outside href={`${REPO_URL}/issues`} label={text.contact.issues} note={text.newTab} />
            <Outside href={`${REPO_URL}/security/policy`} label={text.contact.security} note={text.newTab} />
          </p>
        </Block>
      </ul>
    </>
  )
}
