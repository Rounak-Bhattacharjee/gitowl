import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cleanName, NAME_MAX } from '../badges'
import type { SetId } from '../levels'
import { drawPost, loadArt, toBlob } from '../postImage'
import { strings } from '../strings'
import { Confetti } from './Confetti'
import { Dialog } from './Dialog'
import { PinStand } from './PinStand'

const FREE_FILE_AFTER_MS = 10_000

// Behind the name step: round the pin and down the sides, clear of the words, slots and buttons.
const NAME_CONFETTI = [[6, 9], [17, 2], [27, 18], [11, 28], [31, 4], [68, 3], [77, 15], [88, 7], [93, 27], [70, 27], [5, 43], [93, 45], [3, 95], [11, 99], [88, 98], [95, 93]]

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

/** A CSS time in milliseconds. The build shortens `460ms` to `.46s`, so both units turn up. */
const milliseconds = (time: string) => (parseFloat(time) || 0) * (time.trim().endsWith('ms') ? 1 : 1000)

/** The typed name, a letter to a slot, with a block cursor on the next one. Only the slots in use and the next one
 *  show, so a short name leaves no row of empty dashes (owner, 2026-12-25). Decorative: the field says it all. */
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
      {Array.from({ length: Math.min(NAME_MAX, letters.length + 1) }, (_, at) => (
        <i key={at} className={at < letters.length ? 'is-typed' : at === letters.length ? 'is-next' : undefined}>
          {letters[at]}
        </i>
      ))}
    </p>
  )
}

/** Make a post about a finished set: first the name (skippable), then the image. The caption goes out with Share, unseen.
 *  The name stays in this component's memory: never saved, never sent, gone when the screen closes. */
export function PostCreator({ set, onClose }: { set: SetId; onClose: () => void }) {
  const text = strings.badge
  const [step, setStep] = useState<'name' | 'post'>('name')
  const [typed, setTyped] = useState('')
  // On a phone, focusing the field would open the keyboard over both ways on; the player taps the letters to type.
  // (data-touch is set by inputMode.ts: a finger, or a phone before its first tap.)
  const [byTouch] = useState(() => document.documentElement.hasAttribute('data-touch'))
  const name = cleanName(typed).trim()
  const [logo, setLogo] = useState<HTMLImageElement>()
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // The image is made ahead of the press: Safari only opens the share sheet straight from a tap.
  const file = useRef<File>(undefined)
  // Asked up front with an empty image, so the buttons are right from the first frame.
  const [canShare, setCanShare] = useState(() => !!navigator.canShare?.({ files: [new File([], 'post.png', { type: 'image/png' })] }))
  const [made, setMade] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const nameHeight = useRef(0)

  // The name card grows into the post card instead of jumping. --d-move is 0ms under reduced motion.
  useLayoutEffect(() => {
    const dialog = card.current?.closest('dialog')
    if (step !== 'post' || !dialog?.animate || !nameHeight.current) return
    const style = getComputedStyle(dialog)
    const height = (px: number) => ({ height: `${px}px`, overflow: 'hidden' })
    const grow = dialog.animate([height(nameHeight.current), height(dialog.getBoundingClientRect().height)], {
      duration: milliseconds(style.getPropertyValue('--d-move')),
      easing: style.getPropertyValue('--ease-out').trim() || 'ease-out',
    })
    // The body is a scroller: while the card is still short it would draw a scrollbar, and keep it.
    const body = card.current!.parentElement!
    body.style.overflow = 'hidden'
    void grow.finished.finally(() => (body.style.overflow = ''))
  }, [step])
  // Nothing moves while the player types: the first letter lands the pin and ends the confetti and sparks.
  const finishDecoration = (field: HTMLElement) => {
    field.closest('dialog')?.getAnimations?.({ subtree: true }).forEach((each) => {
      if ((each as CSSAnimation).animationName?.startsWith('pin-')) each.finish()
    })
  }
  const toPost = () => {
    // Let go of the name field first: the keyboard starts to close and the screen takes its full size now, so the post
    // card grows to its real height. Measured with the keyboard's height, it grew short, then snapped to full size.
    const field = document.activeElement
    if (field instanceof HTMLInputElement && field.closest('dialog') === card.current?.closest('dialog')) field.blur()
    nameHeight.current = card.current?.closest('dialog')?.getBoundingClientRect().height ?? 0
    setStep('post')
  }

  // The share sheet shows the words with the image; most places they go keep them (Instagram drops them).
  const full = () => `${text.post[set].caption}\n${location.origin}${location.pathname}`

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
    file.current = undefined
    setMade(false)
    try {
      drawPost(canvas.current, set, name, logo)
    } catch {
      setMessage(text.imageFailed)
      return
    }
    let current = true
    void toBlob(canvas.current).then((blob) => {
      if (!current) return
      if (!blob) return setMessage(text.imageFailed)
      file.current = new File([blob], text.file(set), { type: 'image/png' })
      setMade(true)
      setCanShare(!!navigator.canShare?.({ files: [file.current] }))
    })
    return () => {
      current = false
    }
  }, [step, ready, set, name, logo, text])

  useEffect(() => {
    if (step === 'post') heading.current?.focus({ preventScroll: true })
  }, [step])

  const share = async () => {
    if (!file.current) return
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
  return (
    <Dialog label={text.creator(set)} closeLabel={text.close} onClose={onClose} className={step === 'name' ? 'card post-card is-name' : 'card post-card is-post'}>
      <div ref={card} hidden />
      {/* The card's header, as on every other card. It says what to do; the image already names the set. */}
      {step === 'post' && (
        <h2 ref={heading} tabIndex={-1} className="post-band">
          {text.postTitle}
        </h2>
      )}
      {step === 'name' ? (
        <form
          className="post-step is-naming"
          onSubmit={(event) => {
            event.preventDefault()
            toPost()
          }}
        >
          <Confetti sets={[{ spots: NAME_CONFETTI }]} />
          {/* The arcade name screen: the real field lies unseen over the letters, so typing, paste and phone keyboards all work. */}
          <div className={`name-pin is-${set}`}>
            <PinStand set={set} won />
          </div>
          <div className="arcade">
            <h2>
              <label htmlFor="post-name">{text.nameTitle}</label>
            </h2>
            <NameSlots value={typed} />
            <input
              id="post-name"
              className="arcade-input"
              value={typed}
              onChange={(event) => {
                finishDecoration(event.currentTarget)
                setTyped((event.nativeEvent as InputEvent).isComposing ? event.target.value : cleanName(event.target.value))
              }}
              onCompositionEnd={(event) => setTyped(cleanName(event.currentTarget.value))}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-describedby="post-privacy"
              data-autofocus={byTouch ? undefined : true}
            />
          </div>
          {/* A tap here keeps the focus in the field: otherwise the pin comes back as the field lets go, pushes the button out from under the finger, and the tap is lost (owner's iPhone, 2026-12-24). */}
          <div className="post-actions" onMouseDown={(event) => event.preventDefault()}>
            {/* Takes the first focus on a phone instead of the field (the sheet would otherwise pick the field, the first control). */}
            <button type="submit" className="sticker-btn is-primary is-big" data-autofocus={byTouch ? true : undefined}>
              {text.next}
            </button>
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setTyped('')
                toPost()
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
          <canvas ref={canvas} className="post-image" role="img" aria-label={`${name ? text.post[set].named(name) : text.post[set].unnamed}. ${text.post[set].sub}`} />
          <div className="post-side">
            <div className="post-actions">
              {/* Without a share sheet (some desktop browsers) there is only the image to save. */}
              {canShare && (
                <button type="button" className="sticker-btn is-primary is-big" onClick={share}>
                  {text.share}
                </button>
              )}
              {message !== text.imageFailed && (
                <button type="button" className={canShare ? 'sticker-btn' : 'sticker-btn is-primary is-big'} onClick={download} aria-disabled={!made}>
                  {text.download}
                </button>
              )}
            </div>
            <p role="status" className={message === text.imageFailed ? 'post-status is-error' : 'post-status'}>
              {message}
            </p>
          </div>
        </div>
      )}
    </Dialog>
  )
}
