# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner. They are the only signed-in user, and they use the apps every day on a desktop computer with a mouse, a keyboard, and a wide window.

Other people never sign in. They only see read-only pages that the owner shares by link, such as a shared trip at `/share/trip`.

The owner is also a developer who uses React Lab to practice and to try new React, Next.js, and Convex patterns.

## Product Purpose

React Lab is a personal suite of apps for daily life, and a place to practice frontend engineering. Both purposes have equal weight.

- The apps hold real data, so they must be dependable, fast to use, and correct.
- The codebase is a learning ground, so idiomatic, high-quality patterns matter as much as the result.

Success means the owner reaches for these apps instead of a third-party tool, and each app is a clean example of how to build that kind of interface.

## Positioning

Every app shares one Convex backend and one data model that the owner controls. Two clients use the same data: this desktop web app, and an Android app in `../react-lab-expo`. AI agents can read and change the same data through an MCP connector in `convex/mcp`, within the permissions the owner sets in Settings, under Agents.

## Operating Context

The record covers the apps under `/apps`:

- **Todo:** tasks in lists and views.
- **Finance:** transactions, accounts, and monthly budgets. Money is US dollars, stored as whole cents. A source spreadsheet syncs into it.
- **Trip:** trips with days, stops in visit order, and stays. Money is whole Vietnamese dong (VND). Trips can be shared by link.
- **Grocery:** a shopping list of items. A group, such as a recipe or a repair job, collects the items for one purpose.
- **Workout:** exercises and workout logs.
- **Box:** physical boxes, the items packed in them, and tags. An item without a box is in the Unboxed list.
- **Movie:** browse and search movies.
- **Weather:** current weather.

The design system showcase (`/design-system`), the playground, the replicas, and the home page are lab areas. This record does not cover them.

## Capabilities and Constraints

- **The web app is optimized for desktop use only.** Phone users use the Android app. The web app stays responsive, but it does not get a phone-optimized UI.
- **Both clients match features, not layouts.** A feature on both clients keeps the same data and behavior. Each client designs its own UI for its platform.
- **Sign-in is Google through Better Auth.** The Android app signs in through the web app's `/api/auth` proxy.
- **Agents are first-class clients.** A data change must stay valid when an agent makes it through MCP, not only when the UI makes it.
- **Stack:** Next.js (App Router), React, Convex, Tailwind CSS, Base UI with shadcn-style components, TanStack Query.

## Evidence on Hand

The real data lives in the Convex deployments. Use it, or realistic samples of it, when you design or test a screen. Do not invent marketing copy, testimonials, or user counts: the product has one user and no public audience.

## Product Principles

1. **Daily-use speed first.** The owner opens these apps many times a day. Fewer steps and keyboard access beat novelty.
2. **One source of truth.** The web app, the Android app, and agents read and write the same data. Do not fork behavior between clients.
3. **Desktop sets the bar.** Design for the desktop. Smaller windows must work, but they do not set the design.
4. **Craft is part of the product.** Because this is also a practice ground, the idiomatic solution is the preferred solution.

## Accessibility & Inclusion

Every main task must work from the keyboard, focus must always be visible, and no action can hide behind hover only. Motion respects the system reduced-motion setting.
