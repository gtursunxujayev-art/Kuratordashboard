// Offline/intensiv class days moved from Saturday-Sunday to Friday-Saturday for any
// course run whose own startDate is on/after this cutover. The cutover is per-run
// (keyed off that run's startDate), not a single global "today" check, so runs that
// started before the cutover keep their original Sat-Sun schedule for their lifetime.
export const OFFLINE_SCHEDULE_CUTOVER_DATE = new Date(2026, 8, 1); // 2026-09-01, local

export type CourseCategory = 'online' | 'intensiv' | 'offline' | 'additional_service';

export function normalizeCourseCategory(value: string): CourseCategory {
  const normalized = value.trim().toLowerCase();
  if (
    normalized.includes('additional')
    || normalized.includes("qo'shimcha")
    || normalized.includes('qo‘shimcha')
    || normalized.includes('xizmat')
    || normalized.includes('servis')
    || normalized.includes('service')
  ) {
    return 'additional_service';
  }
  if (normalized.includes('intens')) return 'intensiv';
  if (normalized.includes('online') || normalized.includes('onlayn')) return 'online';
  return 'offline';
}

export function isOfflineLikeCategory(category: string): boolean {
  const normalized = normalizeCourseCategory(category);
  return normalized === 'offline' || normalized === 'intensiv';
}

// The two weekday numbers (0=Sun..6=Sat) used as class days for an offline/intensiv
// run with the given startDate. Returns null for online/additional_service, which
// have no fixed weekend-style class-day pair.
export function classWeekdaysForRun(category: string, runStartDate: Date): [number, number] | null {
  if (!isOfflineLikeCategory(category)) return null;
  return runStartDate.getTime() >= OFFLINE_SCHEDULE_CUTOVER_DATE.getTime()
    ? [5, 6] // Friday + Saturday
    : [6, 0]; // Saturday + Sunday
}

export function isClassDayForRun(date: Date, category: string, runStartDate: Date): boolean {
  const pair = classWeekdaysForRun(category, runStartDate);
  if (!pair) return false;
  const day = date.getDay();
  return day === pair[0] || day === pair[1];
}

// The single rule for which days a mashq (exercise) can be logged. Every list and
// save path must use this, so a mashq shown to a curator is always saveable.
// - offline/intensiv: class mashq on the oqim's class days; daily mashq
//   (homework/extra) on every other day — Sun–Thu for Fri/Sat oqims, Mon–Fri for
//   older Sat/Sun oqims.
// - online / additional service: class mashq (live lessons) Mon–Sat; daily mashq Mon–Fri.
export function isExerciseEligibleOnDate(
  type: string,
  date: Date,
  category: string,
  runStartDate: Date,
): boolean {
  if (isOfflineLikeCategory(category)) {
    const classDay = isClassDayForRun(date, category, runStartDate);
    if (type === 'class') return classDay;
    if (type === 'homework' || type === 'extra') return !classDay;
    return true;
  }
  const day = date.getDay();
  // Online live lessons ("Jonli dars") run Monday–Saturday.
  if (type === 'class') return day >= 1 && day <= 6;
  if (type === 'homework' || type === 'extra') return day >= 1 && day <= 5;
  return true;
}

// Weekday a course "week" (1-hafta, 2-hafta, …) starts on. Fri/Sat oqims start their
// weeks on Sunday — week 1 is just Fri+Sat, then Sun–Thu daily mashq + Fri/Sat class.
// Older Sat/Sun oqims and online courses keep Monday weeks.
export function courseWeekStartDay(category: string, runStartDate: Date): 0 | 1 {
  const pair = classWeekdaysForRun(category, runStartDate);
  return pair && pair[0] === 5 ? 0 : 1;
}

// Date range of course week N (1-based), end exclusive, clamped to the run. Week 1 runs
// from the run start up to the first weekStartDay after it; later weeks are 7-day blocks.
export function courseWeekRange(params: {
  weekNumber: number;
  runStart: Date;
  runEndExclusive: Date;
  weekStartDay: 0 | 1;
}): { from: Date; to: Date } {
  const { weekNumber, runStart, runEndExclusive, weekStartDay } = params;
  const daysToNextWeek = ((weekStartDay - runStart.getDay() + 7) % 7) || 7;
  const firstWeekEnd = new Date(runStart);
  firstWeekEnd.setDate(firstWeekEnd.getDate() + daysToNextWeek);

  let from = runStart;
  let to = firstWeekEnd;
  if (weekNumber > 1) {
    from = new Date(firstWeekEnd);
    from.setDate(from.getDate() + (weekNumber - 2) * 7);
    to = new Date(from);
    to.setDate(to.getDate() + 7);
  }
  return {
    from: from.getTime() > runStart.getTime() ? from : runStart,
    to: to.getTime() < runEndExclusive.getTime() ? to : runEndExclusive,
  };
}

// Required start weekday (1=Mon, 5=Fri, 6=Sat) for a *candidate* startDate being
// validated when creating/editing a course run. Online is always Monday. Offline/
// intensiv is Friday if the candidate date is on/after the cutover, else Saturday
// (matching whatever rule was in force on that date).
export function requiredStartDayForCategory(category: string, candidateStartDate: Date): 1 | 5 | 6 | null {
  const normalized = normalizeCourseCategory(category);
  if (normalized === 'additional_service') return null;
  if (normalized === 'online') return 1;
  return candidateStartDate.getTime() >= OFFLINE_SCHEDULE_CUTOVER_DATE.getTime() ? 5 : 6;
}

export function requiredStartDayLabel(day: 1 | 5 | 6): string {
  if (day === 1) return 'dushanba';
  if (day === 5) return 'juma';
  return 'shanba';
}

// Online starts Monday, Offline/Intensiv starts Friday (>= cutover) or Saturday
// (< cutover). Additional-service courses can start any day and span full calendar
// weeks from that day. The day-offset arithmetic only branches on "Monday-start" vs
// everything else, so Friday-start and Saturday-start share the same formula —
// verified by hand: start + (weeks*7-6) days always lands one weekday after start,
// so a Friday-start run ends on the Saturday of its final week, exactly analogous to
// a Saturday-start run ending on the Sunday of its final week.
export function computeEndDate(startDate: Date, durationWeeks: number, courseCategory: string): Date {
  const requiredDay = requiredStartDayForCategory(courseCategory, startDate);
  const dayOffset =
    requiredDay === null
      ? (durationWeeks * 7 - 1)
      : (requiredDay === 1 ? (durationWeeks * 7 - 1) : (durationWeeks * 7 - 6));
  const end = new Date(startDate);
  end.setDate(end.getDate() + dayOffset);
  return end;
}
