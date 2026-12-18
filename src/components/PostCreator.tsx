import { useEffect, useRef, useState } from 'react'
import { cleanName, NAME_MAX } from '../badges'
import type { SetId } from '../levels'
import { drawPost, loadArt, toBlob } from '../postImage'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

const FREE_FILE_AFTER_MS = 10_000

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), FREE_FILE_AFTER_MS)
}

// One letter to a slot suits these scripts. Others join letters, stack marks or run right to left, so they show as one word.
const SLOTTED = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}\p{N} \-'’.]*$/u

/** The typed name, a letter to a slot, with a block cursor on the next one. Decorative: the field says it all. */
function NameSlots({ value }: { value: string }) {
  if (!SLOTTED.test(value)) {
    return (
      <p className="name-word" dir="auto" aria-hidden="true">
        {value}
      </p>
    )
  }
  const letters = Array.from(new Intl.Segmenter().segment(value), (part) => part.segment)
  return (
    <p className="name-slots" dir="ltr" aria-hidden="true">
      {Array.from({ length: NAME_MAX }, (_, at) => (
        <i key={at} className={at < letters.length ? 'is-typed' : at === letters.length ? 'is-next' : undefined}>
          {letters[at]}
        </i>
      ))}
    </p>
  )
}

/** Make a post about a finished set: first the name (skippable), then the image and its caption.
 *  The name stays in this component's memory: never saved, never sent, gone when the screen closes. */
export function PostCreator({ set, onClose }: { set: SetId; onClose: () => void }) {
  const text = strings.badge
  const [step, setStep] = useState<'name' | 'post'>('name')
  const [typed, setTyped] = useState('')
  const name = cleanName(typed).trim()
  const [caption, setCaption] = useState<string>(text.post[set].caption)
  const [logo, setLogo] = useState<HTMLImageElement>()
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const captionField = useRef<HTMLTextAreaElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // The image is made ahead of the press: Safari only opens the share sheet straight from a tap.
  const file = useRef<File>(undefined)
  const [canShare, setCanShare] = useState(false)

  const full = () => `${caption}\n${location.origin}${location.pathname}`

  useEffect(() => {
    let open = true
    void loadArt().then((image) => {
      if (!open) return
      setLogo(image)
      setReady(true)
    })
    return () => {
      open = false
    }
  }, [])

  useEffect(() => {
    if (step !== 'post' || !ready || !canvas.current) return
    drawPost(canvas.current, set, name, logo)
    file.current = undefined
    let current = true
    void toBlob(canvas.current).then((blob) => {
      if (!current || !blob) return
      file.current = new File([blob], text.file(set), { type: 'image/png' })
      setCanShare(!!navigator.canShare?.({ files: [file.current] }))
    })
    return () => {
      current = false
    }
  }, [step, ready, set, name, logo, text])

  useEffect(() => {
    if (step === 'post') heading.current?.focus({ preventScroll: true })
  }, [step])

  // Where the device has no share sheet (most desktop browsers), Share saves the image and copies the caption instead.
  const share = async () => {
    if (!file.current) return
    if (!canShare) {
      saveFile(file.current, file.current.name)
      try {
        await navigator.clipboard.writeText(full())
        setMessage(text.shareSaved)
      } catch {
        captionField.current?.select()
        setMessage(text.copyFailed)
      }
      return
    }
    try {
      await navigator.share({ files: [file.current], text: full() })
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setMessage(text.shareFailed)
    }
  }
  const download = () => {
    if (!file.current) return
    saveFile(file.current, file.current.name)
    setMessage(text.downloaded)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(full())
      setMessage(text.copied)
    } catch {
      // No clipboard: select the caption so one keyboard shortcut copies it.
      captionField.current?.select()
      setMessage(text.copyFailed)
    }
  }

  return (
    <Dialog label={text.creator(set)} closeLabel={text.close} onClose={onClose} className={step === 'name' ? 'card post-card is-name' : 'card post-card is-post'}>
      <p className="post-band">{text.yourPin(set)}</p>
      {step === 'name' ? (
        <form
          className="post-step"
          onSubmit={(event) => {
            event.preventDefault()
            setStep('post')
          }}
        >
          {/* The arcade name screen: the real field lies unseen over the letters, so typing, paste and phone keyboards all work. */}
          <div className="arcade">
            <h2>
              <label htmlFor="post-name">{text.nameTitle}</label>
            </h2>
            <NameSlots value={typed} />
            <input
              id="post-name"
              className="arcade-input"
              value={typed}
              onChange={(event) => setTyped((event.nativeEvent as InputEvent).isComposing ? event.target.value : cleanName(event.target.value))}
              onCompositionEnd={(event) => setTyped(cleanName(event.currentTarget.value))}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-describedby="post-privacy"
              data-autofocus
            />
          </div>
          <div className="post-actions">
            <button type="submit" className="sticker-btn is-primary is-big">
              {text.next}
            </button>
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setTyped('')
                setStep('post')
              }}
            >
              {text.skip}
            </button>
          </div>
          <p id="post-privacy" className="post-privacy">
            {text.privacy}
          </p>
        </form>
      ) : (
        <div className="post-step is-post">
          <h2 ref={heading} tabIndex={-1} className="sr-only">
            {text.postTitle}
          </h2>
          <canvas ref={canvas} className="post-image" role="img" aria-label={`${name ? text.post[set].named(name) : text.post[set].unnamed}. ${text.post[set].sub}`} />
          <div className="post-side">
            <div className="post-caption">
              <label htmlFor="post-caption" className="sr-only">
                {text.caption}
              </label>
              <textarea id="post-caption" ref={captionField} value={caption} rows={3} onChange={(event) => setCaption(event.target.value)} />
              <button type="button" className="icon-button" aria-label={text.copy} title={text.copy} onClick={copy}>
                <Icon name={message === text.copied ? 'tick' : 'copy'} />
              </button>
            </div>
            <div className="post-actions">
              <button type="button" className="sticker-btn is-primary is-big" onClick={share}>
                {text.share}
              </button>
              <button type="button" className="sticker-btn" onClick={download}>
                {text.download}
              </button>
            </div>
            <p role="status" className="post-status">
              {message}
            </p>
          </div>
        </div>
      )}
    </Dialog>
  )
}
