/* Finance limits that the Convex functions and the UI share */

export const MAX_BUDGETS = 20

export const MAX_ACCOUNTS = 20

export const MAX_NAME_LENGTH = 40

export const MAX_MERCHANT_LENGTH = 60

export const MAX_NOTE_LENGTH = 200

export const MAX_EXTERNAL_ID_LENGTH = 200

export const LAST4_PATTERN = /^\d{4}$/

export const MAX_DEBIT_CARDS = 5

export const BANK_ISSUERS = [
  "chase",
  "bank-of-america",
  "capital-one",
  "td-bank",
] as const

export const WALLET_ISSUERS = ["paypal"] as const

export const ACCOUNT_ISSUERS = [...BANK_ISSUERS, ...WALLET_ISSUERS] as const

export type AccountIssuer = (typeof ACCOUNT_ISSUERS)[number]

export const ISSUER_LABELS: Record<AccountIssuer, string> = {
  chase: "Chase",
  "bank-of-america": "Bank of America",
  "capital-one": "Capital One",
  "td-bank": "TD Bank",
  paypal: "PayPal",
}

export const PAYMENT_NETWORKS = ["visa", "mastercard"] as const

export type PaymentNetwork = (typeof PAYMENT_NETWORKS)[number]

export const NETWORK_LABELS: Record<PaymentNetwork, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
}

export function isAccountIssuer(value: string): value is AccountIssuer {
  return (ACCOUNT_ISSUERS as readonly string[]).includes(value)
}

export function isPaymentNetwork(value: string): value is PaymentNetwork {
  return (PAYMENT_NETWORKS as readonly string[]).includes(value)
}

/* A bank issues cards and bank accounts. A wallet provider issues only the wallet. */
export function getIssuersForKind(kind: string): readonly AccountIssuer[] {
  if (kind === "wallet") return WALLET_ISSUERS
  if (kind === "cash") return []
  return BANK_ISSUERS
}

/* Only a card runs on a payment network */
export function hasNetwork(kind: string) {
  return kind === "credit" || kind === "debit"
}

/* A wallet such as PayPal charges a linked card or bank account. PayPal accepts credit cards too. */
export function canFundWallet(kind: string) {
  return kind === "credit" || kind === "debit" || kind === "bank"
}

/* A debit card draws from a bank account and holds no money, so the bank account lists it */
export function hasDebitCards(kind: string) {
  return kind === "bank"
}

/* Cash and a wallet have no card or account number */
export function hasLast4(kind: string) {
  return kind !== "cash" && kind !== "wallet"
}

/* Lucide icon names. Each name must exist in lucide-react and in lucide-react-native. */
export const BUDGET_ICONS = [
  "wallet",
  "shopping-cart",
  "utensils",
  "coffee",
  "pizza",
  "beer",
  "house",
  "zap",
  "droplet",
  "wifi",
  "smartphone",
  "tv",
  "repeat",
  "sofa",
  "wrench",
  "car",
  "fuel",
  "circle-parking",
  "bus",
  "bike",
  "plane",
  "tree-palm",
  "heart-pulse",
  "pill",
  "dumbbell",
  "scissors",
  "sparkles",
  "shirt",
  "shopping-bag",
  "gift",
  "baby",
  "paw-print",
  "graduation-cap",
  "book-open",
  "gamepad-2",
  "film",
  "headphones",
  "ticket",
  "laptop",
  "briefcase",
  "credit-card",
  "landmark",
  "receipt",
  "shield",
  "piggy-bank",
  "trending-up",
  "hand-heart",
  "tag",
] as const

export type BudgetIcon = (typeof BUDGET_ICONS)[number]

export const DEFAULT_BUDGET_ICON: BudgetIcon = "wallet"

export function isBudgetIcon(value: string): value is BudgetIcon {
  return (BUDGET_ICONS as readonly string[]).includes(value)
}
