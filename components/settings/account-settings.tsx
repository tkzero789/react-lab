"use client"

/* Account section of the settings dialog */

import { LogOut } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useSignOut } from "@/hooks/use-auth-actions"
import { authClient } from "@/lib/auth-client"
import { SettingsGroup, SettingsRow } from "./settings-group"

export function AccountSettings() {
  const { data: session } = authClient.useSession()
  const { isSigningOut, signOut } = useSignOut()
  const user = session?.user
  if (!user) return null

  return (
    <div className="flex flex-col gap-6 pt-1 pb-4">
      <SettingsGroup title="Profile">
        <div className="flex items-center gap-3 p-3">
          <Avatar className="size-10">
            <AvatarImage src={user.image ?? undefined} />
            <AvatarFallback>
              {user.name.charAt(0).toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="grid min-w-0 text-sm">
            <span className="truncate font-medium">{user.name}</span>
            <span className="truncate text-muted-foreground">{user.email}</span>
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup title="Session">
        <SettingsRow
          title="Sign out"
          description="Sign out of React Lab in this browser."
        >
          {/* Sign-out flips Convex to Unauthenticated, so the dialog unmounts and needs no close call */}
          <Button
            variant="outline"
            size="sm"
            onClick={signOut}
            disabled={isSigningOut}
          >
            {isSigningOut ? <Spinner /> : <LogOut />}
            Sign out
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </div>
  )
}
