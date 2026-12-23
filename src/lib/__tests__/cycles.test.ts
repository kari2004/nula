import { describe, expect, it } from 'vitest'
import type { DailyLog } from '../../types/nula'
import { computeCycles, formatCycleSpanLabel, getCycleDayInfo } from '../cycles'
import { generatePcosDemoLogs } from '../demo'

function makeLog(date: string, overrides: Partial<DailyLog> = {}): DailyLog {
  return {
    date,
    flow: 'none',
    pain: 0,
    fatigue: 0,
    symptoms: [],
    supplements: [],
    note: '',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('cycles engine', () => {
  it('detects normal 28d, short 18d, and long 65d PCOS cycles automatically', () => {
    const logs: DailyLog[] = [
      // Cycle 1: Jan 1 (4 bleed days)
      makeLog('2026-01-01', { flow: 'light' }),
      makeLog('2026-01-02', { flow: 'heavy' }),
      makeLog('2026-01-03', { flow: 'medium' }),
      makeLog('2026-01-04', { flow: 'light' }),
      // Cycle 2: Jan 29 (28-day gap — typical)
      makeLog('2026-01-29', { flow: 'medium' }),
      makeLog('2026-01-30', { flow: 'heavy' }),
      // Cycle 3: Feb 16 (18-day gap — short <21d)
      makeLog('2026-02-16', { flow: 'light' }),
      makeLog('2026-02-17', { flow: 'medium' }),
      // Cycle 4: Apr 22 (65-day gap — long >35d)
      makeLog('2026-04-22', { flow: 'heavy' }),
      makeLog('2026-04-23', { flow: 'medium' }),
    ]

    const cycles = computeCycles(logs)
    expect(cycles).toHaveLength(4)

    expect(cycles[0]).toMatchObject({
      startDate: '2026-01-01',
      gapDays: 28,
      bleedDays: 4,
      isIrregular: false,
      irregularityLabel: 'typical',
      source: 'auto',
    })
    expect(cycles[1]).toMatchObject({
      startDate: '2026-01-29',
      gapDays: 18,
      bleedDays: 2,
      isIrregular: true,
      irregularityLabel: 'short',
      source: 'auto',
    })
    expect(cycles[2]).toMatchObject({
      startDate: '2026-02-16',
      gapDays: 65,
      bleedDays: 2,
      isIrregular: true,
      irregularityLabel: 'long',
      source: 'auto',
    })
    expect(cycles[3]).toMatchObject({
      startDate: '2026-04-22',
      gapDays: null,
      bleedDays: 2,
      isIrregular: false,
      irregularityLabel: 'ongoing',
    })
  })

  it('ignores isolated spotting and respects <10 bleed-free days', () => {
    const logs: DailyLog[] = [
      makeLog('2026-03-01', { flow: 'medium' }),
      makeLog('2026-03-03', { flow: 'light' }),
      // Bleed-free days between Mar 3 and Mar 12 = 8 days (< 10) -> same cycle
      makeLog('2026-03-12', { flow: 'light' }),
      // Mid-cycle spotting well after 10 days -> does NOT auto-start a cycle
      makeLog('2026-03-28', { flow: 'spotting' }),
    ]

    const cycles = computeCycles(logs)
    expect(cycles).toHaveLength(1)
    expect(cycles[0].startDate).toBe('2026-03-01')
    expect(cycles[0].bleedDays).toBe(3)
  })

  it('honors manual isCycleStart true/false overrides', () => {
    const logs: DailyLog[] = [
      makeLog('2026-03-01', { flow: 'medium' }),
      // Force manual start on spotting day
      makeLog('2026-03-15', { flow: 'spotting', isCycleStart: true }),
      // Suppress auto-start after >10 bleed-free days
      makeLog('2026-04-10', { flow: 'light', isCycleStart: false }),
    ]

    const cycles = computeCycles(logs)
    expect(cycles).toHaveLength(2)
    expect(cycles[1].startDate).toBe('2026-03-15')
    expect(cycles[1].source).toBe('manual')
  })

  it('computes accurate Cycle Day info and flags >35d stretches calmly', () => {
    const logs: DailyLog[] = [makeLog('2026-01-01', { flow: 'heavy' })]
    const info = getCycleDayInfo(logs, '2026-02-07')
    expect(info.cycleDay).toBe(38)
    expect(info.isAfterLongStretch).toBe(true)
    expect(info.cycleStartDate).toBe('2026-01-01')
  })

  it('produces exact 44d, 29d, and 51d irregular gaps in the 128-day PCOS demo dataset', () => {
    const demoLogs = generatePcosDemoLogs('2026-12-23')
    const cycles = computeCycles(demoLogs)
    expect(cycles).toHaveLength(4)
    expect(cycles.map((c) => c.gapDays)).toEqual([44, 29, 51, null])
    expect(cycles[0].isIrregular).toBe(true)
    expect(cycles[1].isIrregular).toBe(false)
    expect(cycles[2].isIrregular).toBe(true)
  })

  it('formats objective, non-diagnostic cycle span labels', () => {
    expect(formatCycleSpanLabel('long')).toBe('36+ day span')
    expect(formatCycleSpanLabel('short')).toBe('Under 21d span')
    expect(formatCycleSpanLabel('typical')).toBe('21–35d span')
    expect(formatCycleSpanLabel('typical', { ascii: true })).toBe('21-35d span')
    expect(formatCycleSpanLabel('ongoing')).toBe('Ongoing')
  })
})
