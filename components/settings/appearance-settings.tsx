"use client"

/* Appearance section of the settings dialog */

import { Monitor, Moon, Sun } from "lucide-react"

import { useTheme } from "@/components/theme/theme-provider"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { SettingsGroup, SettingsRow } from "./settings-group"

const THEMES = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
]

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="flex flex-col gap-6 pt-1 pb-4">
      <SettingsGroup>
        <SettingsRow
          title="Theme"
          description="Use a light or dark theme, or follow the system setting."
        >
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-label="Theme"
            value={theme ? [theme] : []}
            onValueChange={([next]) => next && setTheme(next)}
          >
            {THEMES.map(({ value, label, icon: Icon }) => (
              <Tooltip key={value}>
                <TooltipTrigger
                  render={<ToggleGroupItem value={value} aria-label={label} />}
                >
                  <Icon />
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
              </Tooltip>
            ))}
          </ToggleGroup>
        </SettingsRow>
      </SettingsGroup>
    </div>
  )
}
