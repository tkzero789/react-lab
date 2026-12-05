/* Bank, wallet, and card network logos for finance accounts */

import type { ComponentType, SVGProps } from "react"
import BankOfAmericaIcon from "@/components/icons/bank-of-america-icon"
import CapitalOneIcon from "@/components/icons/capital-one-icon"
import ChaseIcon from "@/components/icons/chase-icon"
import MastercardIcon from "@/components/icons/mastercard-icon"
import PaypalIcon from "@/components/icons/paypal-icon"
import TdBankIcon from "@/components/icons/td-bank-icon"
import VisaIcon from "@/components/icons/visa-icon"
import { cn } from "@/lib/utils"
import {
  isAccountIssuer,
  isPaymentNetwork,
  type AccountIssuer,
  type PaymentNetwork,
} from "@/types/finance"
import type { Account } from "../lib/transactions"

export type Logo = ComponentType<SVGProps<SVGSVGElement>>

export const ISSUER_LOGOS: Record<AccountIssuer, Logo> = {
  chase: ChaseIcon,
  "bank-of-america": BankOfAmericaIcon,
  "capital-one": CapitalOneIcon,
  "td-bank": TdBankIcon,
  paypal: PaypalIcon,
}

export const NETWORK_LOGOS: Record<PaymentNetwork, Logo> = {
  visa: VisaIcon,
  mastercard: MastercardIcon,
}

const sizes = {
  sm: "h-4",
  md: "h-5",
}

type Size = keyof typeof sizes

/* The logos have different widths, so the height is fixed and the width follows. size-auto opts out of the size-4 that buttons and selects give to an svg. */
export function BrandLogo({
  logo: Logo,
  size = "md",
  className,
}: {
  logo: Logo
  size?: Size
  className?: string
}) {
  return (
    <Logo
      aria-hidden
      className={cn(
        "size-auto shrink-0 rounded-xs bg-finance-logo-surface",
        sizes[size],
        className
      )}
    />
  )
}

/* A stored value can be an option that the app no longer has, so the lookup checks it */
export function getAccountLogo(account: Account): Logo | undefined {
  if (account.issuer && isAccountIssuer(account.issuer)) {
    return ISSUER_LOGOS[account.issuer]
  }
  if (account.network && isPaymentNetwork(account.network)) {
    return NETWORK_LOGOS[account.network]
  }
  return undefined
}

export default function AccountLogo({
  account,
  size,
  className,
}: {
  account: Account
  size?: Size
  className?: string
}) {
  const logo = getAccountLogo(account)
  if (!logo) return null
  return <BrandLogo logo={logo} size={size} className={className} />
}
