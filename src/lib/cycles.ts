import { FLOW_META } from '../types/nula'
import type { CycleDayInfo, CycleRecord, DailyLog } from '../types/nula'
import { addDays, diffDays } from './dates'

/** Minimum bleed-free days before active bleed auto-triggers a new cycle start. */
export const AUTO_CYCLE_GAP_DAYS = 10
export const SHORT_CYCLE_THRESHOLD = 21
export const LONG_CYCLE_THRESHOLD = 35

export function isBleedLog(log: DailyLog | undefined): boolean {
  if (!log) return false
  return FLOW_META[log.flow].isBleed
}

export function classifyCycleGap(
  gapDays: number | null,
): Pick<CycleRecord, 'isIrregular' | 'irregularityLabel'> {
  if (gapDays === null) {
    return { isIrregular: false, irregularityLabel: 'ongoing' }
  }
  if (gapDays < SHORT_CYCLE_THRESHOLD) {
    return { isIrregular: true, irregularityLabel: 'short' }
  }
  if (gapDays > LONG_CYCLE_THRESHOLD) {
    return { isIrregular: true, irregularityLabel: 'long' }
  }
  return { isIrregular: false, irregularityLabel: 'typical' }
}

/** Objective, descriptive diary-math span label (non-diagnostic). */
export function formatCycleSpanLabel(
  label: CycleRecord['irregularityLabel'],
  options?: { ascii?: boolean },
): string {
  if (label === 'ongoing') return 'Ongoing'
  if (label === 'short') return 'Under 21d span'
  if (label === 'long') return '36+ day span'
  return options?.ascii ? '21-35d span' : '21–35d span'
}

interface CycleStartMarker {
  date: string
  source: 'auto' | 'manual'
}

/**
 * Detects cycle start markers in chronological order.
 * - Spotting alone never auto-triggers a new cycle start.
 * - Active bleed (light / medium / heavy) auto-triggers a new cycle start when it is the
 *   first logged bleed day or follows >= 10 bleed-free days.
 * - Manual `isCycleStart: true` always marks a cycle start.
 * - Manual `isCycleStart: false` suppresses auto-detection on that date.
 */
export function detectCycleStarts(logs: DailyLog[]): CycleStartMarker[] {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date))
  const starts: CycleStartMarker[] = []
  let lastBleedDate: string | null = null

  for (const log of sorted) {
    const bleed = isBleedLog(log)

    if (log.isCycleStart === true) {
      starts.push({ date: log.date, source: 'manual' })
      if (bleed) {
        lastBleedDate = log.date
      }
      continue
    }

    if (bleed) {
      const gapSinceLastBleed = lastBleedDate ? diffDays(lastBleedDate, log.date) : null
      const bleedFreeDays = gapSinceLastBleed !== null ? gapSinceLastBleed - 1 : null
      const shouldAutoStart =
        log.isCycleStart !== false &&
        (lastBleedDate === null ||
          (bleedFreeDays !== null && bleedFreeDays >= AUTO_CYCLE_GAP_DAYS))

      if (shouldAutoStart) {
        starts.push({ date: log.date, source: 'auto' })
      }
      lastBleedDate = log.date
    }
  }

  return starts
}

/** Builds chronological CycleRecord entries with gap lengths and bleed durations. */
export function computeCycles(logs: DailyLog[]): CycleRecord[] {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date))
  const starts = detectCycleStarts(sorted)
  if (starts.length === 0) return []

  const cycles: CycleRecord[] = []

  for (let i = 0; i < starts.length; i++) {
    const current = starts[i]
    const next = starts[i + 1] ?? null
    const gapDays = next ? diffDays(current.date, next.date) : null
    const endDate = next ? addDays(next.date, -1) : null

    const bleedDays = sorted.filter((log) => {
      if (!isBleedLog(log)) return false
      if (log.date < current.date) return false
      if (next && log.date >= next.date) return false
      return true
    }).length

    const { isIrregular, irregularityLabel } = classifyCycleGap(gapDays)

    cycles.push({
      startDate: current.date,
      endDate,
      gapDays,
      bleedDays,
      isIrregular,
      irregularityLabel,
      source: current.source,
    })
  }

  return cycles
}

/** Returns cycle-day status for any chosen date (never shame-framed). */
export function getCycleDayInfo(logs: DailyLog[], targetDate: string): CycleDayInfo {
  const starts = detectCycleStarts(logs)
  let active: CycleStartMarker | null = null

  for (const start of starts) {
    if (start.date <= targetDate) {
      active = start
    } else {
      break
    }
  }

  if (!active) {
    return {
      date: targetDate,
      cycleDay: null,
      cycleStartDate: null,
      isCycleStart: false,
      startSource: null,
      isAfterLongStretch: false,
    }
  }

  const cycleDay = diffDays(active.date, targetDate) + 1
  return {
    date: targetDate,
    cycleDay,
    cycleStartDate: active.date,
    isCycleStart: active.date === targetDate,
    startSource: active.date === targetDate ? active.source : null,
    isAfterLongStretch: cycleDay > LONG_CYCLE_THRESHOLD,
  }
}

export function getGentleCycleStatus(info: CycleDayInfo): string {
  if (info.cycleDay === null) {
    return 'Start gently whenever you are ready — your rhythm unfolds at your own pace.'
  }
  if (info.isCycleStart) {
    return `Day 1 of a new cycle • Rest softly and hydrate if you can.`
  }
  if (info.cycleDay > LONG_CYCLE_THRESHOLD) {
    return `Cycle Day ${info.cycleDay} • Every rhythm is valid — we're tracking yours.`
  }
  if (info.cycleDay <= 6) {
    return `Early cycle days • Go easy on yourself today.`
  }
  return `Steadily logging your rhythm — every check-in helps clarify patterns.`
}
