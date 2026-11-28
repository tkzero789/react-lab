/* Lucide component, label, and search words for each budget icon */

import {
  BabyIcon,
  BeerIcon,
  BikeIcon,
  BookOpenIcon,
  BriefcaseIcon,
  BusIcon,
  CarIcon,
  CircleParkingIcon,
  CoffeeIcon,
  CreditCardIcon,
  DropletIcon,
  DumbbellIcon,
  FilmIcon,
  FuelIcon,
  Gamepad2Icon,
  GiftIcon,
  GraduationCapIcon,
  HandHeartIcon,
  HeadphonesIcon,
  HeartPulseIcon,
  HouseIcon,
  LandmarkIcon,
  LaptopIcon,
  PawPrintIcon,
  PiggyBankIcon,
  PillIcon,
  PizzaIcon,
  PlaneIcon,
  ReceiptIcon,
  RepeatIcon,
  ScissorsIcon,
  ShieldIcon,
  ShirtIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  SmartphoneIcon,
  SofaIcon,
  SparklesIcon,
  TagIcon,
  TicketIcon,
  TreePalmIcon,
  TrendingUpIcon,
  TvIcon,
  UtensilsIcon,
  WalletIcon,
  WifiIcon,
  WrenchIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react"
import {
  BUDGET_ICONS,
  DEFAULT_BUDGET_ICON,
  isBudgetIcon,
  type BudgetIcon,
} from "@/types/finance"
import { DEFAULT_TINT, isTint } from "@/types/tint"

type BudgetIconEntry = {
  Icon: LucideIcon
  label: string
  /* Extra words for the search, so that "food" finds Dining */
  words: string
}

/* Import each icon by name. The full lucide icon map adds every icon to the bundle. */
const ENTRIES: Record<BudgetIcon, BudgetIconEntry> = {
  wallet: { Icon: WalletIcon, label: "Wallet", words: "money general cash" },
  "shopping-cart": {
    Icon: ShoppingCartIcon,
    label: "Groceries",
    words: "food supermarket cart",
  },
  utensils: {
    Icon: UtensilsIcon,
    label: "Dining",
    words: "food restaurant eat",
  },
  coffee: { Icon: CoffeeIcon, label: "Coffee", words: "cafe drink tea" },
  pizza: { Icon: PizzaIcon, label: "Takeout", words: "food delivery fast" },
  beer: { Icon: BeerIcon, label: "Drinks", words: "bar alcohol nightlife" },
  house: { Icon: HouseIcon, label: "Housing", words: "rent mortgage home" },
  zap: { Icon: ZapIcon, label: "Electricity", words: "utilities power" },
  droplet: { Icon: DropletIcon, label: "Water", words: "utilities" },
  wifi: { Icon: WifiIcon, label: "Internet", words: "utilities broadband" },
  smartphone: { Icon: SmartphoneIcon, label: "Phone", words: "mobile cell" },
  tv: { Icon: TvIcon, label: "Streaming", words: "television video" },
  repeat: {
    Icon: RepeatIcon,
    label: "Subscriptions",
    words: "recurring monthly",
  },
  sofa: { Icon: SofaIcon, label: "Furniture", words: "home decor" },
  wrench: { Icon: WrenchIcon, label: "Repairs", words: "maintenance tools" },
  car: { Icon: CarIcon, label: "Car", words: "auto vehicle" },
  fuel: { Icon: FuelIcon, label: "Gas", words: "fuel petrol car" },
  "circle-parking": {
    Icon: CircleParkingIcon,
    label: "Parking",
    words: "car",
  },
  bus: { Icon: BusIcon, label: "Transit", words: "public transport train" },
  bike: { Icon: BikeIcon, label: "Bike", words: "cycling scooter" },
  plane: { Icon: PlaneIcon, label: "Flights", words: "travel airfare" },
  "tree-palm": {
    Icon: TreePalmIcon,
    label: "Vacation",
    words: "travel holiday beach",
  },
  "heart-pulse": {
    Icon: HeartPulseIcon,
    label: "Health",
    words: "medical doctor",
  },
  pill: { Icon: PillIcon, label: "Pharmacy", words: "medicine health" },
  dumbbell: { Icon: DumbbellIcon, label: "Fitness", words: "gym sport" },
  scissors: {
    Icon: ScissorsIcon,
    label: "Personal care",
    words: "haircut salon",
  },
  sparkles: { Icon: SparklesIcon, label: "Beauty", words: "cosmetics" },
  shirt: { Icon: ShirtIcon, label: "Clothing", words: "apparel fashion" },
  "shopping-bag": {
    Icon: ShoppingBagIcon,
    label: "Shopping",
    words: "retail store",
  },
  gift: { Icon: GiftIcon, label: "Gifts", words: "presents birthday" },
  baby: { Icon: BabyIcon, label: "Kids", words: "children childcare" },
  "paw-print": { Icon: PawPrintIcon, label: "Pets", words: "dog cat vet" },
  "graduation-cap": {
    Icon: GraduationCapIcon,
    label: "Education",
    words: "school tuition course",
  },
  "book-open": { Icon: BookOpenIcon, label: "Books", words: "reading" },
  "gamepad-2": { Icon: Gamepad2Icon, label: "Games", words: "gaming" },
  film: { Icon: FilmIcon, label: "Movies", words: "cinema entertainment" },
  headphones: { Icon: HeadphonesIcon, label: "Music", words: "audio" },
  ticket: { Icon: TicketIcon, label: "Events", words: "concert show" },
  laptop: { Icon: LaptopIcon, label: "Tech", words: "electronics computer" },
  briefcase: { Icon: BriefcaseIcon, label: "Work", words: "business office" },
  "credit-card": {
    Icon: CreditCardIcon,
    label: "Debt",
    words: "loan card payment",
  },
  landmark: { Icon: LandmarkIcon, label: "Taxes", words: "government bank" },
  receipt: { Icon: ReceiptIcon, label: "Bills", words: "fees" },
  shield: { Icon: ShieldIcon, label: "Insurance", words: "protection" },
  "piggy-bank": { Icon: PiggyBankIcon, label: "Savings", words: "save" },
  "trending-up": {
    Icon: TrendingUpIcon,
    label: "Investments",
    words: "stocks invest",
  },
  "hand-heart": {
    Icon: HandHeartIcon,
    label: "Charity",
    words: "donation giving",
  },
  tag: { Icon: TagIcon, label: "Other", words: "misc general" },
}

export const BUDGET_ICON_ITEMS = BUDGET_ICONS.map((key) => ({
  key,
  ...ENTRIES[key],
}))

/* An older or newer client can store a name that this list does not have, so fall back to the default */
export function getBudgetIcon(icon: string | undefined) {
  return icon && isBudgetIcon(icon) ? icon : DEFAULT_BUDGET_ICON
}

export function getBudgetIconEntry(icon: string | undefined) {
  return ENTRIES[getBudgetIcon(icon)]
}

export function getBudgetTint(color: string | undefined) {
  return color && isTint(color) ? color : DEFAULT_TINT
}

export function searchBudgetIcons(query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return BUDGET_ICON_ITEMS
  return BUDGET_ICON_ITEMS.filter((item) =>
    `${item.label} ${item.key} ${item.words}`.toLowerCase().includes(q)
  )
}
