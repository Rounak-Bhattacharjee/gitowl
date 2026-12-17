import { Fragment } from 'react'

/** A sentence from strings.ts with `commands` set as code and **warnings** in bold, so they are not lost in it. */
export function Marked({ text }: { text: string }) {
  return text.split(/(\*\*.+?\*\*|`[^`]+`)/).map((part, at) => {
    if (part.startsWith('**')) return <strong key={at}><Marked text={part.slice(2, -2)} /></strong>
    if (part.startsWith('`')) return <code key={at}>{part.slice(1, -1)}</code>
    return <Fragment key={at}>{part}</Fragment>
  })
}
