/* Left panel of the finance app with the views */

import { Button } from "@/components/ui/button"
import { VIEWS, type View } from "../lib/views"

type Props = {
  view: View
  counts: Partial<Record<View, number>>
  onSelectView: (view: View) => void
}

export default function FinanceNav({ view, counts, onSelectView }: Props) {
  return (
    <nav aria-label="Finance views" className="p-3">
      <ul className="flex flex-col gap-0.5">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <li key={id}>
            <Button
              variant={view === id ? "muted" : "ghost"}
              aria-current={view === id ? "page" : undefined}
              onClick={() => onSelectView(id)}
              className="w-full min-w-0 justify-start font-normal aria-[current=page]:font-medium [&_svg]:text-muted-foreground"
            >
              <Icon />
              {label}
              <span className="ml-auto text-xs leading-none font-normal text-muted-foreground tabular-nums">
                {counts[id] || null}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
