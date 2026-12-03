import type { KeyboardEvent } from 'react'
import { Icon, type IconName } from './Icon'

type Props<T extends string> = {
  label: string
  tabs: readonly { id: T; text: string; icon: IconName }[]
  selected: T
  /** Prefix for tab ids; the panel they switch is `${prefix}-panel`. */
  prefix: string
  onSelect: (id: T) => void
}

/** A segmented switch. Left and Right move between the choices, as in any tab list. */
export function Tabs<T extends string>({ label, tabs, selected, prefix, onSelect }: Props<T>) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = tabs[(tabs.findIndex((tab) => tab.id === selected) + step + tabs.length) % tabs.length]
    onSelect(next.id)
    event.currentTarget.querySelector<HTMLElement>(`#${prefix}-${next.id}`)?.focus()
  }
  return (
    <div className="seg" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => (
        <button
          type="button"
          role="tab"
          key={tab.id}
          id={`${prefix}-${tab.id}`}
          className="hit"
          aria-selected={tab.id === selected}
          aria-controls={`${prefix}-panel`}
          tabIndex={tab.id === selected ? 0 : -1}
          onClick={() => onSelect(tab.id)}
        >
          <Icon name={tab.icon} />
          {tab.text}
        </button>
      ))}
    </div>
  )
}
