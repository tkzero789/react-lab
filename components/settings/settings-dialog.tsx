"use client"

/* Settings dialog with a section nav on the left and the selected section on the right */

import React from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { MotionConfig } from "motion/react"
import {
  ArrowLeftIcon,
  BotIcon,
  CircleUserIcon,
  SunMoonIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react"

import StepTransition, {
  type Direction,
} from "@/app/apps/workout/components/step-transition"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { AccountSettings } from "./account-settings"
import { AgentSettings, NewToken } from "./agent-settings"
import { AppearanceSettings } from "./appearance-settings"

export type SettingsSection = "account" | "appearance" | "agents"

const SECTIONS: { value: SettingsSection; label: string; icon: LucideIcon }[] =
  [
    { value: "account", label: "Account", icon: CircleUserIcon },
    { value: "appearance", label: "Appearance", icon: SunMoonIcon },
    { value: "agents", label: "Agents", icon: BotIcon },
  ]

const PANEL_CLASS =
  "h-full scroll-fade scrollbar-thin overflow-y-auto overscroll-contain px-4"

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [section, setSection] = React.useState<SettingsSection>("account")
  const [token, setToken] = React.useState<string | null>(null)
  const [direction, setDirection] = React.useState<Direction>(1)

  const isTokenStep = section === "agents" && token !== null
  const title = isTokenStep
    ? "New token"
    : SECTIONS.find((item) => item.value === section)?.label

  function showToken(next: string | null) {
    setDirection(next ? 1 : -1)
    setToken(next)
  }

  /* Reset after the close animation, so the user does not see the change. The reset also drops a new token from memory. */
  function handleOpenChangeComplete(isOpen: boolean) {
    if (isOpen) return
    setSection("account")
    setToken(null)
  }

  return (
    <MotionConfig reducedMotion="user">
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={handleOpenChangeComplete}
      >
        <DialogContent
          fixedHeight
          className="overflow-hidden md:h-[min(40rem,calc(100dvh-4rem))] md:max-w-3xl"
        >
          <Tabs
            orientation="vertical"
            value={section}
            onValueChange={(value) => setSection(value as SettingsSection)}
            className="min-h-0 flex-1 flex-col gap-0 md:flex-row"
          >
            <div className="flex shrink-0 flex-col border-b p-2 md:w-52 md:border-r md:border-b-0">
              <DialogTitle className="flex h-10 items-center px-2 max-md:pr-10">
                Settings
              </DialogTitle>
              {/* In a narrow window the nav is a row that scrolls, so every section stays one tap away */}
              <TabsPrimitive.List className="flex scroll-fade-x [scrollbar-width:none] gap-1 overflow-x-auto md:flex-col md:overflow-visible">
                {SECTIONS.map(({ value, label, icon: Icon }) => (
                  <TabsPrimitive.Tab
                    key={value}
                    value={value}
                    className="flex h-8 shrink-0 pressable items-center gap-2 rounded-md px-2 text-sm text-muted-foreground outline-none hover:bg-button-ghost-hover hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-focus-ring active:bg-button-ghost-hover active:text-foreground data-active:bg-muted data-active:font-medium data-active:text-foreground [&_svg]:size-4 [&_svg]:shrink-0"
                  >
                    <Icon />
                    {label}
                  </TabsPrimitive.Tab>
                ))}
              </TabsPrimitive.List>
            </div>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {/* The tab row already names the section in a narrow window. The header shows there only for the back button. */}
              <div
                className={cn(
                  "flex h-12 shrink-0 items-center gap-1 pr-12 pl-4",
                  isTokenStep ? "pl-2" : "max-md:hidden"
                )}
              >
                {isTokenStep && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Back"
                    onClick={() => showToken(null)}
                  >
                    <ArrowLeftIcon />
                  </Button>
                )}
                <h2 className="text-base leading-none font-medium">{title}</h2>
              </div>

              <TabsContent value="account" className="min-h-0">
                <div className={PANEL_CLASS}>
                  <AccountSettings />
                </div>
              </TabsContent>
              <TabsContent value="appearance" className="min-h-0">
                <div className={PANEL_CLASS}>
                  <AppearanceSettings />
                </div>
              </TabsContent>
              <TabsContent value="agents" className="min-h-0">
                <StepTransition
                  stepKey={isTokenStep ? "token" : "agents"}
                  direction={direction}
                  fill
                >
                  {token ? (
                    <NewToken token={token} onDone={() => showToken(null)} />
                  ) : (
                    <AgentSettings onTokenCreated={showToken} />
                  )}
                </StepTransition>
              </TabsContent>
            </div>
          </Tabs>

          {/* The close button is last in the DOM, so the dialog opens with focus on the section nav */}
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-2.5 right-2"
              >
                <XIcon />
                <span className="sr-only">Close</span>
              </Button>
            }
          />
        </DialogContent>
      </Dialog>
    </MotionConfig>
  )
}
