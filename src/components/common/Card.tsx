import type { ReactNode } from 'react'

interface Props {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Card({ title, action, children, className = '' }: Props) {
  return (
    <div className={`bg-panel rounded-lg border border-border p-4 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-3">
          {title && (
            <h3 className="text-xs font-semibold text-fg-muted uppercase tracking-wider">{title}</h3>
          )}
          {action}
        </div>
      )}
      {children}
    </div>
  )
}
