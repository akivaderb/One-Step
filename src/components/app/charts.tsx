import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const config = {
  pct: { label: "Habits kept", color: "var(--chart-1)" },
} satisfies ChartConfig;

const grid = "var(--border)";
const tick = { fill: "var(--muted-foreground)", fontSize: 12 };

export type DayPoint = { label: string; date: string; pct: number | null };
export type WeekPoint = { label: string; start: string; pct: number | null };

/** Seven columns, one per day: the share of habits kept. One series, so no legend. */
export function DaysChart({ data }: { data: DayPoint[] }) {
  const total = data.filter((d) => d.pct !== null);
  const avg = total.length
    ? Math.round(total.reduce((a, b) => a + (b.pct ?? 0), 0) / total.length)
    : 0;
  return (
    <figure>
      <ChartContainer
        config={config}
        className="h-52 w-full"
        role="img"
        aria-label={`Share of habits kept each day this week. Average ${avg} percent.`}
      >
        <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tick} />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tickLine={false}
            axisLine={false}
            tick={tick}
          />
          <ChartTooltip
            cursor={{ fill: "var(--secondary)", opacity: 0.6 }}
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(v, _n, item) => (
                  <span>
                    {(item.payload as DayPoint).label}: {String(v)}%
                  </span>
                )}
              />
            }
          />
          <Bar
            isAnimationActive={false}
            dataKey="pct"
            fill="var(--color-pct)"
            barSize={24}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ChartContainer>
      <figcaption className="sr-only">
        <table>
          <caption>Habits kept per day</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.date}>
                <th scope="row">{d.date}</th>
                <td>{d.pct === null ? "no habits" : `${d.pct}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}

/** Eight weeks of average consistency. One line, ringed end dot. */
export function WeeksChart({ data }: { data: WeekPoint[] }) {
  const last = data.length - 1;
  return (
    <figure>
      <ChartContainer
        config={config}
        className="h-52 w-full"
        role="img"
        aria-label="Average share of habits kept, per week, over the last eight weeks."
      >
        <AreaChart data={data} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={tick}
            interval="preserveStartEnd"
            minTickGap={28}
            padding={{ left: 12, right: 12 }}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tickLine={false}
            axisLine={false}
            tick={tick}
          />
          <ChartTooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4 }}
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(v, _n, item) => (
                  <span>
                    Week of {(item.payload as WeekPoint).label}: {String(v)}%
                  </span>
                )}
              />
            }
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="pct"
            stroke="var(--color-pct)"
            strokeWidth={2}
            fill="var(--color-pct)"
            fillOpacity={0.1}
            connectNulls
            dot={(p: { cx?: number; cy?: number; index?: number; value?: number | null }) =>
              p.index === last && p.value != null && p.cx != null && p.cy != null ? (
                <circle
                  key="end"
                  cx={p.cx}
                  cy={p.cy}
                  r={5}
                  fill="var(--color-pct)"
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ) : (
                <g key={`d${p.index ?? 0}`} />
              )
            }
            activeDot={{ r: 5, fill: "var(--color-pct)", stroke: "var(--card)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ChartContainer>
      <figcaption className="sr-only">
        <table>
          <caption>Average habits kept per week</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.start}>
                <th scope="row">Week of {d.start}</th>
                <td>{d.pct === null ? "no habits" : `${d.pct}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}
