// Date helpers. Dates are plain "YYYY-MM-DD" strings in the viewer's local time.

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const today = () => toDateStr(new Date());

export function parseDate(s: string): Date {
  const [y = 1970, m = 1, d = 1] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

/** The last `n` days ending at `end`, oldest first. */
export function lastDays(n: number, end: string = today()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)));
}

/** Weeks start on Sunday, so the weekly review lands on Sunday. */
export function weekStart(s: string): string {
  return addDays(s, -parseDate(s).getDay());
}

export function shortDay(s: string): string {
  return parseDate(s).toLocaleDateString(undefined, { weekday: "short" });
}

export function shortDate(s: string): string {
  return parseDate(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Quarter keys look like "2027-Q1". */
export function quarterOf(s: string): string {
  const [y = 1970, m = 1] = s.split("-").map(Number);
  return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
}

export function splitQuarter(q: string): { year: number; n: number } {
  const [y = "1970", n = "1"] = q.split("-Q");
  return { year: Number(y), n: Number(n) };
}

export function nextQuarter(q: string): string {
  const { year, n } = splitQuarter(q);
  return n === 4 ? `${year + 1}-Q1` : `${year}-Q${n + 1}`;
}

export function prevQuarter(q: string): string {
  const { year, n } = splitQuarter(q);
  return n === 1 ? `${year - 1}-Q4` : `${year}-Q${n - 1}`;
}

export function quarterLabel(q: string): string {
  const { year, n } = splitQuarter(q);
  return `Q${n} ${year}`;
}

export function quarterRange(q: string): [string, string] {
  const { year, n } = splitQuarter(q);
  const startMonth = (n - 1) * 3;
  return [
    toDateStr(new Date(year, startMonth, 1, 12)),
    toDateStr(new Date(year, startMonth + 3, 0, 12)),
  ];
}

export function quartersOfYear(year: number): string[] {
  return [1, 2, 3, 4].map((n) => `${year}-Q${n}`);
}

/** In the last month of a quarter, planning for the next one is the natural move. */
export function defaultPlanningQuarter(s: string = today()): string {
  const [, m = 1] = s.split("-").map(Number);
  const q = quarterOf(s);
  return (m - 1) % 3 === 2 ? nextQuarter(q) : q;
}
