import { useState, type ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
  defaultOpen?: boolean
  // Modo controlado -ej. para que el padre sepa si está abierto y evite
  // pedir datos que solo hacen falta cuando la sección está visible-. Sin
  // estos props, se comporta como antes (estado propio no controlado).
  open?: boolean
  onToggle?: (open: boolean) => void
}

export function Collapsible({ title, children, defaultOpen = false, open: openProp, onToggle }: Props) {
  const [openState, setOpenState] = useState(defaultOpen)
  const open = openProp ?? openState
  const toggle = () => (onToggle ? onToggle(!open) : setOpenState((o) => !o))

  return (
    <div className="border-t border-border pt-4 flex flex-col gap-4">
      <button
        type="button"
        onClick={toggle}
        className="flex items-center justify-between text-xs text-fg-muted font-semibold uppercase tracking-wider"
      >
        {title}
        <span className={`transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && <div className="flex flex-col gap-4">{children}</div>}
    </div>
  )
}
