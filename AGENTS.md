# React Lab

The desktop client of React Lab. The mobile client is the Android app in `../react-lab-expo`. Both clients use the Convex backend in this repo and share the same data.

## Project docs

- **`PRODUCT.md`** holds the users, the purpose, the apps, and the product principles. Read it before you plan a feature.
- **`DESIGN.md`** holds the design language: color, typography, layout, the panel layout, shapes, components, overlays, and interaction states. **Read it before any UI change,** even a small one.
- **This file** holds the architecture, the code conventions, and the hard rules below.

## Platform priority

This web app is optimized for desktop use only. Phone users use the Expo app. The web app stays responsive, but it does not get a phone-optimized UI or UX. See `DESIGN.md`, section Layout.

- **Match features with the Expo app, not layouts.** A feature on both clients keeps the same data and behavior. Each client designs its own UI for its own platform. See `../react-lab-expo/AGENTS.md`.

## UI hard rules

These rules apply to every UI edit. `DESIGN.md` gives the full rules and the reasons.

- **Colors:** use only defined color tokens. Do not use an opacity modifier (`bg-muted/30`) or an arbitrary color (`bg-[#f4f4f5]`). Add a new token with `color-mix`, for light and dark, when you need a new shade.
- **Radius:** use only `rounded-none`, `rounded-xs`, `rounded-sm`, `rounded-md`, and `rounded-full`. `rounded-lg` does not exist. `rounded-md` is the default for surfaces and controls.
- **Hover and press:** give every `hover:` color the same `active:` color, and pair `group-hover:` with `group-active:`. Add `pressable` to pressable elements.
- **Keyboard:** every main task works from the keyboard. Do not hide an action behind hover only.
- **Responsive:** design for desktop. Do not build mobile-only variants or `useIsMobile()` branches. Use responsive CSS on the same component.
- **Overlays:** use the same overlay on all screen sizes. One flow uses one `Dialog`, and only an `AlertDialog` can open on top of it.

## Styling files

Put each style in the correct CSS file in `app/css`:

- `globals.css` holds the global tokens.
- `components.css` holds the tokens and styles for shared UI components.
- `app.css` holds the tokens and styles for one app, such as `--todo-list-blue`.
- `animation.css` holds every animation class, global or app-specific.
- `react-big-calendar.css` holds only the library styles. Do not mix it with other CSS.

### Report violations

- **Do not fix violations silently** in code outside the task.
- **List each violation at the end of the task,** with the file, the line, and the class. Fix it only when the user agrees.

## Code comments

When writing or editing code:

- **File header is the one "what" comment.** The first comment in a file describes what the file is for. Example: `/* User profile settings form */`
- **Every other comment explains "why," never "what" or "how."** Comment sparingly: only when the implementation reason is crucial and non-obvious. The code itself should show what it does and how.
- **Always use block syntax `/* ... */`.** Never use `//` line comments.
- **Keep it plain.** No decorative characters, banners, long horizontal lines, or dash separators. Example: `/* Comment */`
- **Write in ASD-STE100 (Simplified Technical English) style.** Short sentences (max ~20 words), one idea per sentence, active voice, simple present tense, plain approved words (use "use" not "utilize", "do not" not "don't"). Use software engineering terms and technical names (API, cache, request ID, rate limit) when no simple word says it precisely.
- **Punctuation: one sentence gets no period; two or more sentences end every sentence with a period.** Examples: `/* Sort in code because the API does not support ordering */` and `/* The API rejects a request above 100 items. Send the list in batches. */`
- **No history, dates, or counts that go stale.** Git records history. A comment states the current constraint only.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
