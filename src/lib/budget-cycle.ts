/**
 * Budget cycles run from the user's payday to the day before the next one.
 * A payday of 28 on 26 Nov gives the cycle 28 Oct – 27 Nov.
 */

export type BudgetCycle = {
  /** Inclusive YYYY-MM-DD cycle start. */
  start: string;
  /** Inclusive YYYY-MM-DD cycle end. */
  end: string;
  /** Total days in the cycle. */
  days: number;
  /** Days from the start through today (full cycle when no date is given). */
  elapsed: number;
  /** Days from today through the end of the cycle. */
  daysLeft: number;
  /** Short label such as "28 Oct – 27 Nov". */
  label: string;
};

type CycleRange = { start: string; end: string };

const ymd = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const parseYmd = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
};

const dayNumber = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return Math.floor(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) / 86_400_000);
};

const daysInMonth = (year: number, monthIndex: number) =>
  new Date(year, monthIndex + 1, 0).getDate();

/** Paydays that don't exist in a short month use that month's last day. */
function paydayDate(year: number, monthIndex: number, payday: number) {
  const day = Math.min(
    Math.max(1, Math.round(Number(payday) || 1)),
    daysInMonth(year, monthIndex),
  );
  return ymd(new Date(year, monthIndex, day));
}

export function shiftMonthKey(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return "";
  const total = year * 12 + (month - 1) + delta;
  return `${Math.floor(total / 12)}-${String(((total % 12) + 12) % 12 + 1).padStart(2, "0")}`;
}

function rangeForMonth(monthKey: string, payday: number): CycleRange {
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return { start: "", end: "" };
  const start = paydayDate(year, month - 1, payday);
  const [nextYear, nextMonth] = shiftMonthKey(monthKey, 1).split("-").map(Number);
  const nextPayday = parseYmd(paydayDate(nextYear, nextMonth - 1, payday));
  nextPayday.setDate(nextPayday.getDate() - 1);
  return { start, end: ymd(nextPayday) };
}

function shapeCycle(range: CycleRange, today: string | undefined): BudgetCycle {
  const start = parseYmd(range.start);
  const end = parseYmd(range.end);
  const days = dayNumber(range.end) - dayNumber(range.start) + 1;
  const withYear = start.getFullYear() !== end.getFullYear();
  const format = (date: Date) =>
    date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "2-digit" } : {}),
    });

  const elapsed = today
    ? Math.min(days, Math.max(1, dayNumber(today) - dayNumber(range.start) + 1))
    : days;
  const daysLeft = today
    ? Math.max(0, dayNumber(range.end) - dayNumber(today))
    : 0;

  return {
    ...range,
    days,
    elapsed,
    daysLeft,
    label: `${format(start)} – ${format(end)}`,
  };
}

/** Cycle that starts on the payday in the given YYYY-MM month. */
export function cycleForMonth(monthKey: string, payday: number): BudgetCycle {
  return shapeCycle(rangeForMonth(monthKey, payday), undefined);
}

/** Cycle that contains today. */
export function paydayCycleFor(today: Date | string, payday: number): BudgetCycle {
  const dateToday = typeof today === "string" ? today : ymd(today);
  const monthKey = dateToday.slice(0, 7);
  let range = rangeForMonth(monthKey, payday);
  if (dateToday < range.start) {
    range = rangeForMonth(shiftMonthKey(monthKey, -1), payday);
  }
  return shapeCycle(range, dateToday);
}

export function isInCycle(date: string, cycle: Pick<BudgetCycle, "start" | "end">) {
  return date >= cycle.start && date <= cycle.end;
}
