import type {
  DailyLog,
  DailyTrendPoint,
  PatternSummary,
  PreBleedSymptomStat,
  RangeDays,
  SymptomStat,
} from '../types/nula'
import { computeCycles } from './cycles'
import { addDays, diffDays, todayKey } from './dates'

export const HIGH_PAIN_THRESHOLD = 7
export const PRE_BLEED_WINDOW_DAYS = 7

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function hasMeaningfulLog(log: DailyLog): boolean {
  return (
    log.flow !== 'none' ||
    log.isCycleStart === true ||
    log.pain > 0 ||
    log.fatigue > 0 ||
    log.symptoms.length > 0 ||
    log.supplements.length > 0 ||
    log.note.trim().length > 0 ||
    Boolean(log.checkedInAt)
  )
}

export function computePatternSummary(
  logs: DailyLog[],
  rangeDays: RangeDays,
  endDate: string = todayKey(),
): PatternSummary {
  const startDate = addDays(endDate, -(rangeDays - 1))
  const byDate = new Map<string, DailyLog>()
  for (const log of logs) {
    byDate.set(log.date, log)
  }

  const rangeLogs = logs
    .filter((log) => log.date >= startDate && log.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date))

  const allCycles = computeCycles(logs)
  const cyclesInRange = allCycles.filter(
    (c) => c.startDate >= startDate && c.startDate <= endDate,
  )

  const completedGaps = cyclesInRange
    .map((c) => c.gapDays)
    .filter((g): g is number => g !== null)

  const shortestGap = completedGaps.length > 0 ? Math.min(...completedGaps) : null
  const longestGap = completedGaps.length > 0 ? Math.max(...completedGaps) : null
  const averageGap =
    completedGaps.length > 0
      ? round1(completedGaps.reduce((sum, g) => sum + g, 0) / completedGaps.length)
      : null
  const variabilitySpread =
    shortestGap !== null && longestGap !== null ? longestGap - shortestGap : null

  const loggedDays = rangeLogs.length

  // Pain & fatigue averages + peaks
  const avgPain =
    loggedDays > 0
      ? round1(rangeLogs.reduce((sum, l) => sum + l.pain, 0) / loggedDays)
      : null
  const peakPain = loggedDays > 0 ? Math.max(...rangeLogs.map((l) => l.pain)) : null

  const avgFatigue =
    loggedDays > 0
      ? round1(rangeLogs.reduce((sum, l) => sum + l.fatigue, 0) / loggedDays)
      : null
  const peakFatigue = loggedDays > 0 ? Math.max(...rangeLogs.map((l) => l.fatigue)) : null

  const highPainDays = rangeLogs.filter((l) => l.pain >= HIGH_PAIN_THRESHOLD).length

  // Symptom frequencies
  const symptomCounts = new Map<string, number>()
  const supplementMap = new Map<string, number>()

  for (const log of rangeLogs) {
    const uniqueSymptoms = new Set(log.symptoms)
    for (const sym of uniqueSymptoms) {
      symptomCounts.set(sym, (symptomCounts.get(sym) ?? 0) + 1)
    }
    const uniqueSupps = new Set(log.supplements)
    for (const supp of uniqueSupps) {
      supplementMap.set(supp, (supplementMap.get(supp) ?? 0) + 1)
    }
  }

  const allSymptoms: SymptomStat[] = [...symptomCounts.entries()]
    .map(([name, count]) => ({
      name,
      count,
      percentage: loggedDays > 0 ? Math.round((count / loggedDays) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

  const topSymptoms = allSymptoms.slice(0, 4)

  const supplementCounts = [...supplementMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

  // Notable high-flare notes (pain >= 7)
  const highFlareNotes = rangeLogs
    .filter((l) => l.pain >= HIGH_PAIN_THRESHOLD && l.note.trim().length > 0)
    .map((l) => ({
      date: l.date,
      pain: l.pain,
      fatigue: l.fatigue,
      flow: l.flow,
      note: l.note.trim(),
    }))
    .sort((a, b) => b.date.localeCompare(a.date))

  // Pre-bleed symptom correlation (days -7 to -1 before cycle starts within range)
  const preBleedDates = new Set<string>()
  for (const cycle of allCycles) {
    if (cycle.startDate < startDate || cycle.startDate > endDate) continue
    for (let offset = 1; offset <= PRE_BLEED_WINDOW_DAYS; offset++) {
      const candidate = addDays(cycle.startDate, -offset)
      if (byDate.has(candidate) && diffDays(candidate, cycle.startDate) >= 1) {
        preBleedDates.add(candidate)
      }
    }
  }

  const preBleedCounts = new Map<string, number>()
  for (const date of preBleedDates) {
    const log = byDate.get(date)
    if (!log) continue
    for (const sym of new Set(log.symptoms)) {
      preBleedCounts.set(sym, (preBleedCounts.get(sym) ?? 0) + 1)
    }
  }

  const preBleedDaysAnalyzed = preBleedDates.size
  const preBleedSymptoms: PreBleedSymptomStat[] = [...preBleedCounts.entries()]
    .map(([name, daysCount]) => ({
      name,
      daysCount,
      totalPreBleedDays: preBleedDaysAnalyzed,
      percentage:
        preBleedDaysAnalyzed > 0 ? Math.round((daysCount / preBleedDaysAnalyzed) * 100) : 0,
    }))
    .sort((a, b) => b.daysCount - a.daysCount || a.name.localeCompare(b.name))
    .slice(0, 5)

  // Daily trend series for sparkline & heatmap
  const trendPoints: DailyTrendPoint[] = []
  for (let i = 0; i < rangeDays; i++) {
    const date = addDays(startDate, i)
    const log = byDate.get(date)
    trendPoints.push({
      date,
      flow: log?.flow ?? 'none',
      pain: log?.pain ?? 0,
      fatigue: log?.fatigue ?? 0,
      logged: Boolean(log),
      isFlare: Boolean(log && log.pain >= HIGH_PAIN_THRESHOLD),
    })
  }

  return {
    rangeDays,
    startDate,
    endDate,
    loggedDays,
    cycles: cyclesInRange,
    allCyclesCount: allCycles.length,
    cycleCount: cyclesInRange.length,
    completedCycleCount: completedGaps.length,
    shortestGap,
    longestGap,
    averageGap,
    variabilitySpread,
    topSymptoms,
    allSymptoms,
    avgPain,
    peakPain,
    avgFatigue,
    peakFatigue,
    highPainDays,
    supplementCounts,
    highFlareNotes,
    preBleedSymptoms,
    preBleedDaysAnalyzed,
    trendPoints,
  }
}
