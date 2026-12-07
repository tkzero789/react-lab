---
name: React Lab
description: A monochrome desktop workspace for one person's daily apps
colors:
  brand: "oklch(0 0 0)"
  brand-foreground: "oklch(1 0 0)"
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(0.985 0 0)"
  muted: "oklch(0.922 0 0)"
  muted-foreground: "oklch(0.439 0 0)"
  border: "oklch(0.922 0 0)"
  ring: "oklch(0.708 0 0)"
  input: "oklch(0.922 0 0)"
  button-default-hover: "oklch(0.269 0 0)"
  button-ghost-hover: "color-mix(in oklab, oklch(0.967 0 0) 50%, oklch(0.922 0 0) 50%)"
  destructive: "oklch(0.577 0.245 27.325)"
  destructive-muted: "oklch(0.936 0.032 17.717)"
  success: "oklch(0.527 0.154 150.069)"
  warning: "oklch(0.555 0.163 48.998)"
  info: "oklch(0.546 0.245 262.881)"
  trip-route: "oklch(0.546 0.245 262.881)"
  trip-stay: "oklch(0.592 0.249 0.584)"
typography:
  headline:
    fontFamily: "Roboto, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.333
  title:
    fontFamily: "Roboto, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
  subtitle:
    fontFamily: "Roboto, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.556
  body:
    fontFamily: "Roboto, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.429
  label:
    fontFamily: "Roboto, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.333
rounded:
  none: "0px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.brand-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  button-primary-hover:
    backgroundColor: "{colors.button-default-hover}"
  button-ghost:
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  button-ghost-hover:
    backgroundColor: "{colors.button-ghost-hover}"
  button-destructive:
    backgroundColor: "{colors.destructive-muted}"
    textColor: "{colors.destructive}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  input:
    backgroundColor: "{colors.input}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "32px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.md}"
    padding: "16px"
  badge:
    rounded: "{rounded.xs}"
    typography: "{typography.label}"
    padding: "4px 10px"
  tabs-list:
    rounded: "{rounded.full}"
    height: "32px"
---

# Design System: React Lab

## Overview

**Creative North Star: "The Monochrome Desk"**

React Lab looks like a clean desk: black, white, and gray are the identity. The interface is a quiet surface for the owner's own data, so structure is gray and the brand is plain black on white (white on black in dark mode). Color appears only when it carries meaning: a status, a tint that the user chose, or an accent that one app defines for its own data, such as the trip route and the trip stays.

The density is desktop density. The owner uses these apps many times a day with a mouse, a keyboard, and a wide window, so screens are compact, controls are 32px tall, and body text is 14px. Desktop sets the layout, the density, and the interaction model. Smaller windows must work, but they do not set the design.

Shapes are soft but not playful: 12px corners on surfaces and controls, full pills for tabs and switches, and a small press scale that gives every pressable element a physical response.

**Key Characteristics:**
- Monochrome structure, with color reserved for meaning
- Compact desktop density with 32px controls and 14px body text
- Light and dark themes with the same tokens
- Soft 12px corners on surfaces and controls
- Flat surfaces, with thin rings and soft shadows on overlays only
- Every main task works from the keyboard

## Colors

The palette is grayscale ("granite") with a black-and-white brand. Status hues and app accents are the only chroma. Every color comes from a token in `app/css`. The frontmatter shows the light theme. The `.dark` block in `globals.css` maps the same token names to the dark theme.

### Primary
- **Onyx Brand** (`brand`): the primary button, the selected state of strong controls, and anything that is the main action on a screen. It inverts to white in dark mode.

### Secondary
- **Status hues:** `destructive` (ruby), `success` (jade), `warning` (topaz), and `info` (sapphire). Each has a `-muted` background and a `-muted-foreground` text token for soft badges, alerts, and destructive buttons.
- **User tints:** an element with `data-tint` (gray, red, orange, amber, green, teal, blue, violet, pink) sets `tint`, `tint-muted`, and `tint-muted-hover` for itself and its children. Use tints for categories that the user colors, such as todo lists.

### Tertiary
- **App accents:** an app may define its own accent tokens for its own data, in `app.css`. Examples are `trip-route` (sapphire, the route line and stop markers) and `trip-stay` (quartz pink, the stays).

### Neutral
- **Pearl Background** (`background`): the page.
- **Granite Ink** (`foreground`): body text and icons.
- **Paper Card** (`card`): card surfaces, one step off the page.
- **Soft Granite** (`muted`): quiet fills, such as muted buttons and selected rows.
- **Pencil Gray** (`muted-foreground`): secondary text, descriptions, and inactive icons.
- **Hairline** (`border`): borders and dividers.
- **Field Gray** (`input`): input fills. It is one step lighter inside cards, dialogs, sheets, and popovers.

### Named Rules

**The Token-Only Rule.** Use only defined color tokens for every color utility (`bg-`, `text-`, `border-`, `ring-`, `outline-`, `fill-`, `stroke-`, `divide-`, `shadow-`). Examples: `bg-muted`, `bg-button-ghost-hover`, `text-muted-foreground`, or `bg-(--token)` for a CSS variable.

**The No-Modifier Rule.** Do not use an opacity modifier on a color, such as `bg-muted/30` or `ring-ring/50`. Do not use arbitrary color values, such as `bg-[#f4f4f5]` or `bg-[oklch(...)]`.

**The New-Shade Rule.** Add a token when you need a new shade. Define it with `color-mix`, for light and dark, and map it in `@theme inline`. See `--button-ghost-hover`.

**The Whole-Fade Rule.** Use `opacity-*` on an element only when the whole element must fade. It also fades the text and the children.

**The Meaningful-Color Rule.** Color carries meaning: a status, a user tint, or an app accent for that app's data. Do not add color for decoration.

## Typography

**Body Font:** Roboto, 400, 500, and 600 (with `ui-sans-serif, system-ui` as the fallback)
**Emoji Font:** Noto Color Emoji, so emoji match the Android app
**Mono Font:** `ui-monospace` stack, for code only

**Character:** one neutral sans-serif family in three weights. Hierarchy comes from size and weight, not from a second family.

### Hierarchy
- **Headline** (600, 1.5rem, 1.333): the page title, `h1`.
- **Title** (600, 1.25rem, 1.4): a section or panel title, `h2`.
- **Subtitle** (600, 1.125rem, 1.556): a group title, `h3`.
- **Body** (400, 0.875rem, 1.429): list rows, form fields, buttons, and most text. Buttons and labels use 500.
- **Label** (500, 0.75rem, 1.333): badges, meta text, and small labels.

## Layout

The base spacing unit is 4px. Panels use 16px padding, and lists are dense.

### Desktop first

- **Design and test on desktop.** Design for a mouse, a keyboard, and a wide window.
- **Use desktop patterns where they help.** Examples are multi-column layouts, side panels, dense lists and tables, context menus, tooltips, and keyboard shortcuts.
- **Keep every page responsive.** In a narrow window, on a tablet, or on a phone, content must fit, scroll, and stay usable. Nothing can overflow or break.
- **Accept a simpler result on small screens.** A dense table or a wide menu that is usable on a phone is enough. Do not trade desktop quality for mobile polish.
- **Do not build mobile-only variants.** Do not add a second component tree, a mobile-only flow, or `useIsMobile()` branches for a better phone experience. Use responsive CSS on the same component. The one exception is `SidePanel` in the panel layout.

### Panel layout

The main layout of an app is two or three panels: an optional left panel, a middle panel, and an optional right panel. See `app/apps/todo/components/todo-app.tsx`. Its grid is `13rem` and `1fr` from `md`, and `15rem`, `minmax(20rem, 1fr)`, and `minmax(22.5rem, 28.75rem)` from `xl`.

- **The middle panel is the main screen.** It is always on screen, at every window size. It holds the primary content, such as the list.
- **Side panels are columns when they fit, and sheets when they do not.** The left panel opens as a `Sheet` from the left. The right panel opens as a `Sheet` from the right. Use `SidePanel` from `components/layout/side-panel.tsx` for both.
- **Do not stack a panel below the middle panel.** Do not hide the content of a panel on any window size. A sheet gives access to all of it.
- **Use these breakpoints as the default.** Below `md`, both side panels are sheets. From `md`, the left panel is a column. From `xl`, the right panel is a column too. Keep the grid columns and the `useMediaQuery` values on the same breakpoints.
- **Give each sheet one way to open.** A standalone sticky bar at the top of the middle panel holds a `Menu` button on the left, and that button opens the left sheet. The bar has `md:hidden`. See `app/apps/todo/components/todo-menu.tsx`. A selected item opens the right sheet, so its open state comes from the selection.
- **Give each right panel a visible close button.** `SidePanel` removes the default sheet close button, so the panel content must have its own. The left sheet closes with a click outside it, Escape, or a selected item.
- **Make a right sheet non-modal when it never becomes a column.** Give `SidePanel` `modal={false}` when the middle panel needs the full width, as in `app/apps/finance/components/finance-app.tsx`. The sheet floats with no scrim, and the page stays scrollable. A click on another item swaps the content and does not close the sheet. The sheet closes with its close button or Escape. When it opens, focus goes to the sheet itself, so no control shows its tooltip. Tab moves into the controls. An open table row takes the row hover color, `bg-table-row-hover`.
- **Save each change in a right panel at once.** A panel that edits a saved item has no Save button. A choice, such as a select, tab, or picker, saves when it changes. A text field saves on blur or Enter. An invalid value shows its error and does not save. Use `useDraft` and `getCommitProps` from `hooks/use-draft.ts` for a form, or `useCommitOnBlur` for one text field. See `app/apps/todo/components/todo-detail.tsx` and `app/apps/finance/components/transaction-form.tsx`. An add flow keeps its submit button.
- **Close the sheet when its job is done.** Selecting a view closes the left sheet. Adding an item closes the right sheet and shows the middle panel.
- **Keep the last content while a sheet closes.** The sheet stays on screen during the close animation, after the selection clears. See `lastPanel` in `todo-app.tsx`.
- **Keep shortcuts working when a sheet is closed.** A closed sheet unmounts its content. Keep a global shortcut listener, and any dialog that it opens, outside the `SidePanel`.
- **Do not act on keyboard focus when a panel is a sheet.** A sheet takes focus when it opens, so arrow keys only move the focus in the list.
- **Do not show an empty state in a sheet.** A column can show an empty state. A sheet opens only when it has content.

## Elevation & Depth

The system is flat at rest. Cards sit on the page with a hairline border and a one-step lighter fill, not a shadow. Overlays (dialogs, popovers, menus, sheets) lift off the page with a thin `overlay-ring` and a soft `shadow-md`, over a translucent `overlay` scrim when they are modal. The active tab gets `shadow-sm`. The shadow tokens in `globals.css` are deliberately faint: one shared 1px ambient layer plus a short drop.

**The Flat-At-Rest Rule.** Surfaces on the page do not cast shadows. Only an element that floats above the page, such as an overlay or the active tab, gets one.

## Shapes

`--radius` is 16px, and the scale derives from it.

- **Use only `rounded-none`, `rounded-xs`, `rounded-sm`, `rounded-md`, and `rounded-full`.** Side and corner variants follow the same scale, such as `rounded-t-md`. `globals.css` does not define `--radius-lg`, so `rounded-lg` does not exist.
- **`rounded-md` (12px) is the default** for surfaces and controls: cards, dialogs, popovers, menu panels, buttons, toggles, toggle groups, inputs, selects, and sidebar items.
- **`rounded-full` is for round shapes:** tabs, avatars, switches, sliders, radios, progress bars, and pills.
- **`rounded-sm` (8px) is for tooltips and for items inside a menu panel.** An inner radius is the outer radius minus the padding. A `rounded-md` panel with `p-1` gives `rounded-sm` items.
- **`rounded-xs` (4px) is for small inline marks:** badges, `Kbd`, `code`, checkboxes, and chips.
- **`rounded-none` is for joined edges,** such as the inner sides of a group or a range.
- **Do not use bare `rounded` or arbitrary values,** such as `rounded-[10px]`. `rounded-[inherit]` and `rounded-(--cell-radius)` are allowed because they pass a scale value through.

## Components

Components live in `components/ui` and are built on Base UI. Reuse them before you write new markup.

### Buttons
- **Shape:** gently curved (12px), 32px tall by default, with `sm` (28px) and `xs` (24px) sizes and square icon sizes.
- **Variants:** `default` (onyx brand), `outline`, `muted`, `ghost`, `destructive` (soft ruby), `ghost-destructive`, `link`, and `input` (a button that looks like a field, for pickers).
- **Focus:** a 3px `focus-ring` halo and a `ring` border.
- **Disabled:** 50% opacity, no pointer events.

### Inputs / Fields
- **Style:** a filled `input` field with no border, 12px corners, 32px tall.
- **Focus:** a 1px `ring`.
- **Inside overlays:** the `input` token is one step lighter inside cards, dialogs, sheets, and popovers, so a field still reads as a field on a raised surface.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** `card`, with a hairline `border`.
- **Shadow Strategy:** none. See Elevation & Depth.
- **Internal Padding:** 16px.

### Chips and badges
- **Style:** 4px corners, 12px medium text. Status badges use a `-muted` background with a `-muted-foreground` text token.

### Navigation
- **Tabs:** a pill list (`rounded-full`). The active tab gets a fill and `shadow-sm`. A `line` variant marks the active tab with an underline.
- **Sidebar items:** 12px corners, ghost hover.

### Interaction states

- **Give every hover color the same active color.** Write `hover:bg-button-ghost-hover active:bg-button-ghost-hover`. Tailwind applies `hover:` only on devices that can hover, so a touch screen gets no feedback without `active:`.
- **Do the same for group variants.** Pair `group-hover:` with `group-active:`.
- **Add `pressable` to pressable elements** for the press scale (0.98). It is defined in `app/css/animation.css`.
- **Make every main task work from the keyboard.** Enter submits, Escape closes, and focus is always visible.
- **Do not hide an action behind hover only.** Hover can reveal an action, but keyboard focus must reveal it too.

### Overlays

Use the same overlay on all screen sizes. Do not swap a `Dialog`, `Popover`, `DropdownMenu`, or `Select` for a `Drawer` or `NativeSelect` on mobile. A side panel of the panel layout is not an overlay in this rule. It becomes a `Sheet` on a narrow window.

### Multi-step flows

- **Do not stack overlays.** One flow uses one `Dialog`. Only an `AlertDialog` can open on top of it. A `SidePanel` sheet counts as a panel, so a `Dialog` that the panel opens can show on top of the sheet.
- **Show each step inside the same overlay.** Keep the step in state, change the header title, and show a back button after the first step.
- **Animate steps with `StepTransition`** from `app/apps/workout/components/step-transition.tsx`. It slides by direction. Give the `Dialog` a fixed height and set `fill`, so the dialog does not resize between steps.
- **Reset the step in `onOpenChangeComplete`,** not in `onOpenChange`. The reset then happens after the close animation.
- **Wrap the overlay in `<MotionConfig reducedMotion="user">`** so that the system reduced-motion setting applies.
- See `app/apps/workout/components/day-details.tsx`.

### Alert dialog

- **Use `AlertDialog` for a destructive confirmation.** It needs a clear decision.
- **Render the `AlertDialog` inside the overlay content** when the action starts from a `Dialog`. Base UI then treats it as a nested dialog. See the delete step in `app/apps/workout/components/day-details.tsx`.

## Do's and Don'ts

### Do:
- **Do** use a defined color token for every color, and add a new token with `color-mix` for light and dark when you need a new shade.
- **Do** use `rounded-md` (12px) for surfaces and controls, and pick other radii only from the scale in Shapes.
- **Do** pair every `hover:` color with the same `active:` color, and add `pressable` to pressable elements.
- **Do** design the desktop layout first, then make sure narrow windows fit, scroll, and stay usable.
- **Do** keep one overlay per flow and show its steps inside it.

### Don't:
- **Don't** use an opacity modifier on a color (`bg-muted/30`) or an arbitrary color value (`bg-[#f4f4f5]`).
- **Don't** use `rounded-lg`, bare `rounded`, or an arbitrary radius such as `rounded-[10px]`.
- **Don't** add color for decoration. Color is for status, user tints, and app accents.
- **Don't** build a mobile-only component tree or swap an overlay for a `Drawer` on mobile.
- **Don't** hide an action behind hover only.
