---
version: 1
slug: "app-apps-grocery-page-tsx"
primary_target: "app/apps/grocery/page.tsx"
related_targets: ["app/apps/grocery"]
---

# Grocery (web)

Scope: the web Grocery app at /apps/grocery. Mode: Operate.

Audience and job: the owner plans the shopping list at the desk. They add items fast, sort them into groups (a recipe, a repair job), and set prices. Checking off happens mostly on the Android app in the store.

Constraints: panel layout from DESIGN.md, same as Todo. Groups are left-panel views. Prices are secondary: a price per item and a quiet total for the view. Features match the Android app (items, groups, rename, emoji field kept on the data).

## Direction contract

THESIS: The grocery list becomes a desk planning tool in the shared panel layout: groups on the left, a dense list with an always-open quick-add row in the middle, the item editor on the right. It refuses the old centered card column, the floating Add button, and modal add forms.

OWN-WORLD: Monochrome Desk unchanged: grayscale tokens, Roboto, 32px controls, 12px corners, muted fill for selection, the round Todo check. Prices sit in a right-aligned tabular column. Color only for destructive actions.

STORY: The owner picks a group, types "Rice noodles", tabs to quantity and price, presses Enter, and keeps typing. Each item lands in the current group. They check off what they already have and read what is left to spend.

FIRST VIEWPORT: Left 15rem rail: All items, No group, then a Groups section with counts and a new-group button. Middle: the view title (a group title renames in place), the item count and "$x to buy", the quick-add row (name, quantity, price, Add) right below, dense To buy rows (check, name with group names, quantity, price), then a Checked section. Right: the item editor (name, quantity, price, group toggles, delete) or an empty state that says Press N to add an item.

FORM: position 1 of 7 (three panels). seed: none (pinned) "three panel is good enough so I think it would be similar to the todo layout". Signature interaction: keyboard quick-add that keeps focus and files each item in the current group; N focuses it from anywhere.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
