import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clearSaved, fresh, STORAGE_KEY, type Progress } from '../progress'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { REPO_URL } from './Header'
import { Icon } from './Icon'

const text = strings.privacy
export const PRIVACY_ROUTE = '#/privacy'

/** One headed block: the heading on the left on a wide screen, the words beside it. Dividers are borders, as everywhere else. */
function Block({ id, heading, children }: { id: string; heading: string; children: ReactNode }) {
  return (
    <section className="pv-block" aria-labelledby={id}>
      <h2 id={id} className="pv-h2">{heading}</h2>
      <div className="pv-copy">{children}</div>
    </section>
  )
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
  const [message, setMessage] = useState('')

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
    setMessage(text.clear.done)
    queueMicrotask(() => heading.current?.focus({ preventScroll: true }))
  }

  return (
    <>
      <section className="lb-head" aria-labelledby="pv-title">
        <div className="path-head">
          <h1 id="pv-title" className="home-h2" ref={heading} tabIndex={-1}>{text.title}</h1>
          <span className="set-tag">{text.updated}</span>
        </div>
        <p className="home-lead">{text.lead}</p>
      </section>

      <div className="pv-list">
        <Block id="pv-device" heading={text.onDevice.heading}>
          {/* One whole message; the key is picked out in code type so it can be read and copied exactly. */}
          <p>{text.onDevice.intro.split(STORAGE_KEY).flatMap((part, at) => (at ? [<code key={at}>{STORAGE_KEY}</code>, part] : [part]))}</p>
          <ul>
            {text.onDevice.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p>{text.onDevice.after}</p>
        </Block>
        <Block id="pv-leaves" heading={text.leaves.heading}>
          <p>{text.leaves.body}</p>
        </Block>
        <Block id="pv-feedback" heading={text.feedback.heading}>
          <p>{text.feedback.body}</p>
        </Block>
        <Block id="pv-host" heading={text.host.heading}>
          <p>{text.host.body}</p>
        </Block>
      </div>

      <section className="lb-safe" aria-labelledby="pv-clear">
        <div className="lb-safe-copy">
          <h2 id="pv-clear" className="lb-h2">{text.clear.heading}</h2>
          <p>{text.clear.body}</p>
        </div>
        <div className="lb-safe-actions">
          <button type="button" className="sticker-btn" ref={clearButton} onClick={() => setAsking(true)} aria-haspopup="dialog">{text.clear.button}</button>
          {/* Always one line tall, so a message never moves the page. */}
          <p className="lb-message" role="status">{message}</p>
        </div>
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

      <div className="pv-list pv-terms">
        <Block id="pv-practice" heading={text.practice.heading}>
          <p>{text.practice.body}</p>
        </Block>
        <Block id="pv-risk" heading={text.risk.heading}>
          <p>{text.risk.body}</p>
        </Block>
        <Block id="pv-who" heading={text.who.heading}>
          <p>{text.who.body}</p>
        </Block>
        <Block id="pv-affiliation" heading={text.affiliation.heading}>
          <p>{text.affiliation.body}</p>
        </Block>
        <Block id="pv-licence" heading={text.licence.heading}>
          <p>{text.licence.body}</p>
          <p className="pv-links">
            <Outside href="/THIRD-PARTY-NOTICES.txt" label={text.licence.notices} note={text.newTab} />
            <Outside href={`${REPO_URL}/blob/main/LICENSE`} label={text.licence.source} note={text.newTab} />
          </p>
        </Block>
        <Block id="pv-contact" heading={text.contact.heading}>
          <p>{text.contact.body}</p>
          <p className="pv-links">
            <Outside href={`${REPO_URL}/issues`} label={text.contact.issues} note={text.newTab} />
            <Outside href={`${REPO_URL}/security/policy`} label={text.contact.security} note={text.newTab} />
          </p>
        </Block>
      </div>
    </>
  )
}
