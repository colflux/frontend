import { TABS } from './tabsDef'

interface Props {
  activeId: string
  onChange: (tabId: string) => void
}

export function DatosTabs({ activeId, onChange }: Props) {
  return (
    <div data-tour="etl-tabs" className="flex gap-1.5 flex-wrap">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg border border-b-0 transition-colors ${
            t.id === activeId
              ? 'text-brand-teal-dark dark:text-brand-teal-bright bg-brand-teal-light dark:bg-brand-teal/10 border-brand-teal'
              : 'text-fg-muted bg-panel border-border hover:text-fg'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
