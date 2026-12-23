import { describe, expect, it } from 'vitest'
import type { DailyLog } from '../../types/nula'
import { computePatternSummary, hasMeaningfulLog } from '../analytics'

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

describe('analytics engine', () => {
  it('handles an empty log list gracefully', () => {
    const summary = computePatternSummary([], 90, '2026-05-01')
    expect(summary.loggedDays).toBe(0)
    expect(summary.cycleCount).toBe(0)
    expect(summary.shortestGap).toBeNull()
    expect(summary.longestGap).toBeNull()
    expect(summary.averageGap).toBeNull()
    expect(summary.variabilitySpread).toBeNull()
    expect(summary.avgPain).toBeNull()
    expect(summary.topSymptoms).toEqual([])
    expect(summary.trendPoints).toHaveLength(90)
  })

  it('computes gap spread, top 4 symptoms, high-pain days, and pre-bleed correlation', () => {
    const logs: DailyLog[] = [
      // Pre-bleed window for Cycle 1 (starts 2026-02-01 -> -7..-1 is Jan 25..31)
      makeLog('2026-01-26', { symptoms: ['Bloating', 'Anxiety'], pain: 3, fatigue: 5 }),
      makeLog('2026-01-30', { symptoms: ['Bloating', 'Sugar Cravings'], pain: 4, fatigue: 6 }),
      // Outside window (-10)
      makeLog('2026-01-22', { symptoms: ['Headache'], pain: 1, fatigue: 2 }),
      // Cycle 1 start: Feb 1
      makeLog('2026-02-01', {
        flow: 'heavy',
        pain: 8,
        fatigue: 8,
        symptoms: ['Pelvic Pain', 'Bloating'],
        supplements: ['Inositol', 'Magnesium'],
        note: 'Sharp pelvic flare needed heating pad.',
      }),
      // Cycle 2 start: Feb 21 (20d gap — short)
      makeLog('2026-02-21', {
        flow: 'medium',
        pain: 7,
        fatigue: 6,
        symptoms: ['Pelvic Pain', 'Acne Flare'],
        supplements: ['Inositol'],
        note: 'Day 1 flare with back pain.',
      }),
      // Cycle 3 start: Apr 2 (40d gap — long)
      makeLog('2026-04-02', {
        flow: 'light',
        pain: 2,
        fatigue: 3,
        symptoms: ['Bloating', 'Acne Flare', 'Insomnia', 'Brain Fog'],
      }),
    ]

    const summary = computePatternSummary(logs, 90, '2026-04-10')
    expect(summary.loggedDays).toBe(6)
    expect(summary.cycleCount).toBe(3)
    expect(summary.shortestGap).toBe(20)
    expect(summary.longestGap).toBe(40)
    expect(summary.averageGap).toBe(30)
    expect(summary.variabilitySpread).toBe(20)
    expect(summary.highPainDays).toBe(2)
    expect(summary.highFlareNotes).toHaveLength(2)
    expect(summary.topSymptoms).toHaveLength(4)
    expect(summary.topSymptoms[0].name).toBe('Bloating')
    expect(summary.topSymptoms[0].count).toBe(4)

    // Pre-bleed days: Jan 26 and Jan 30 (2 days logged in -7..-1 window)
    expect(summary.preBleedDaysAnalyzed).toBe(2)
    const bloatingPb = summary.preBleedSymptoms.find((s) => s.name === 'Bloating')
    expect(bloatingPb).toMatchObject({
      daysCount: 2,
      totalPreBleedDays: 2,
      percentage: 100,
    })
  })

  it('treats a calm day with checkedInAt timestamp as a meaningful log', () => {
    expect(hasMeaningfulLog(makeLog('2026-05-01'))).toBe(false)
    expect(
      hasMeaningfulLog(makeLog('2026-05-01', { checkedInAt: '2026-05-01T18:48:00.000Z' })),
    ).toBe(true)
  })
})
