"use client"

/* Running spending total for the selected month next to the same total for the month before */

import {
  format,
  getDaysInMonth,
  isSameMonth,
  setDate,
  subMonths,
} from "date-fns"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCents, formatCompactCents } from "../lib/money"
import { isSpending, spendCents, type Transaction } from "../lib/transactions"

/* The repo chart tokens are gray. This hue passes the palette validator on both card surfaces. */
const config = {
  current: {
    label: "This month",
    theme: { light: "#eb6834", dark: "#d95926" },
  },
  previous: { label: "Last month", color: "var(--muted-foreground)" },
} satisfies ChartConfig

type Point = { day: number; current?: number; previous?: number }

function getRunningSpend(transactions: Transaction[], lastDay: number) {
  const daily = new Map<number, number>()
  for (const t of transactions) {
    if (!isSpending(t)) continue
    const day = Number(t.date.slice(8, 10))
    daily.set(day, (daily.get(day) ?? 0) + spendCents(t))
  }

  const totals: number[] = []
  let total = 0
  for (let day = 1; day <= lastDay; day++) {
    total += daily.get(day) ?? 0
    totals.push(total)
  }
  return totals
}

type Props = {
  month: Date
  transactions: Transaction[]
  lastMonthTransactions?: Transaction[]
}

export default function SpendingChart({
  month,
  transactions,
  lastMonthTransactions = [],
}: Props) {
  const today = new Date()
  const previousMonth = subMonths(month, 1)
  /* Stop at today, so the line does not show a flat future */
  const lastDay = isSameMonth(month, today)
    ? today.getDate()
    : getDaysInMonth(month)

  const current = getRunningSpend(transactions, lastDay)
  const previous = getRunningSpend(
    lastMonthTransactions,
    getDaysInMonth(previousMonth)
  )
  const dayCount = Math.max(getDaysInMonth(month), previous.length)
  const data: Point[] = Array.from({ length: dayCount }, (_, i) => ({
    day: i + 1,
    current: current[i],
    previous: previous[i],
  }))

  const spentSoFar = current.at(-1) ?? 0
  /* A shorter last month has no value for this day, so use its last total */
  const previousSoFar = previous[lastDay - 1] ?? previous.at(-1) ?? 0
  const differenceCents = spentSoFar - previousSoFar

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-md border p-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">Spending so far</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {differenceCents === 0
            ? "Same as last month by this day"
            : `${formatCents(Math.abs(differenceCents))} ${differenceCents > 0 ? "more" : "less"} than last month by this day`}
        </p>
      </div>
      <ChartContainer config={config} className="h-56 w-full">
        <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={16}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(cents: number) => formatCompactCents(cents)}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => {
                  const day: number = payload[0]?.payload.day
                  /* Last month can be longer, and setDate rolls an extra day into the next month */
                  return day <= getDaysInMonth(month)
                    ? format(setDate(month, day), "MMM d")
                    : `Day ${day}`
                }}
                formatter={(value, name, item) => (
                  <>
                    <div
                      className="size-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="flex flex-1 justify-between gap-4 leading-none">
                      <span className="text-muted-foreground">
                        {config[name as keyof typeof config].label}
                      </span>
                      <span className="font-mono font-medium text-foreground tabular-nums">
                        {formatCents(Number(value))}
                      </span>
                    </div>
                  </>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Line
            dataKey="previous"
            type="linear"
            stroke="var(--color-previous)"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            dataKey="current"
            type="linear"
            stroke="var(--color-current)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ChartContainer>
    </section>
  )
}
