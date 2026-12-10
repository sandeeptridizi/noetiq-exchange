import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { formatNumber } from "@/lib/format"

export type Series = { key: string; label: string; color: string }

const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" }

function ChartTooltip({
  active,
  payload,
  label,
  series,
  format,
}: {
  active?: boolean
  payload?: { dataKey?: string | number; value?: number }[]
  label?: string
  series: Series[]
  format?: (n: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold">{label}</p>
      {series.map((s) => {
        const p = payload.find((x) => x.dataKey === s.key)
        if (!p) return null
        return (
          <p key={s.key} className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ background: s.color }} />
            <span className="text-muted-foreground">{s.label}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums">{format ? format(p.value ?? 0) : p.value?.toLocaleString("en-IN")}</span>
          </p>
        )
      })}
    </div>
  )
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  )
}

/** Area trend; a small series can ride a right-hand axis via rightKey. */
export function TrendChart({
  data,
  series,
  height = 260,
  rightKey,
  format = formatNumber,
}: {
  data: Record<string, string | number>[]
  series: Series[]
  height?: number
  rightKey?: string
  format?: (n: number) => string
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: rightKey ? 0 : 8, left: -8, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} minTickGap={24} />
        <YAxis yAxisId="left" tickLine={false} axisLine={false} tick={axisTick} tickFormatter={format} width={52} />
        {rightKey && <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} tick={axisTick} width={36} />}
        <Tooltip content={<ChartTooltip series={series} format={format} />} cursor={{ stroke: "var(--border)" }} />
        {series.map((s) => (
          <Area
            key={s.key}
            yAxisId={s.key === rightKey ? "right" : "left"}
            type="monotone"
            dataKey={s.key}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#g-${s.key})`}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Grouped vertical bars over a category axis. */
export function ColumnChart({ data, series, height = 260, format = formatNumber }: { data: Record<string, string | number>[]; series: Series[]; height?: number; format?: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
        <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={format} width={52} />
        <Tooltip content={<ChartTooltip series={series} format={format} />} cursor={{ fill: "var(--muted)" }} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function HBarChart({
  data,
  color = "var(--chart-2)",
  height = 220,
  format = (n: number) => n.toLocaleString("en-IN"),
}: {
  data: { label: string; value: number }[]
  color?: string
  height?: number
  format?: (n: number) => string
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={120} tick={{ fontSize: 12, fill: "var(--foreground)" }} />
        <Tooltip
          cursor={{ fill: "var(--muted)" }}
          content={({ active, payload }) =>
            active && payload?.length ? <div className="rounded-lg border bg-popover px-3 py-1.5 text-xs font-semibold shadow-lg">{format(Number(payload[0].value))}</div> : null
          }
        />
        <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function DonutChart({ data, height = 200, centerLabel = "total" }: { data: { label: string; value: number; color: string }[]; height?: number; centerLabel?: string }) {
  const total = data.reduce((a, d) => a + d.value, 0)
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
            {data.map((d) => (
              <Cell key={d.label} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border bg-popover px-3 py-1.5 text-xs shadow-lg">
                  <span className="font-semibold">{payload[0].name}</span> · {Number(payload[0].value).toLocaleString("en-IN")}
                </div>
              ) : null
            }
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-heading text-2xl font-bold tabular-nums">{formatNumber(total)}</span>
        <span className="text-xs text-muted-foreground">{centerLabel}</span>
      </div>
    </div>
  )
}

/** Legend rows with share percentages, shown beside a donut. */
export function ShareList({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1
  return (
    <ul className="space-y-2 text-sm">
      {data.map((d) => (
        <li key={d.label} className="flex items-center gap-2">
          <span className="size-2.5 shrink-0 rounded-sm" style={{ background: d.color }} />
          <span className="flex-1 truncate">{d.label}</span>
          <span className="font-semibold tabular-nums">{d.value.toLocaleString("en-IN")}</span>
          <span className="w-11 text-right text-xs text-muted-foreground tabular-nums">{Math.round((d.value / total) * 100)}%</span>
        </li>
      ))}
    </ul>
  )
}

export const PALETTE = ["var(--chart-2)", "var(--chart-1)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"]
