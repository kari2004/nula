import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../types/nula'
import type { DailyLog } from '../../types/nula'
import { parseBackupJson, serializeBackup } from '../backup'

describe('JSON backup validation', () => {
  it('round-trips a valid backup cleanly and preserves rememberOnDevice headers only', () => {
    const logs: DailyLog[] = [
      {
        date: '2026-05-01',
        flow: 'heavy',
        isCycleStart: true,
        pain: 8,
        fatigue: 7,
        symptoms: ['Pelvic Pain', 'Bloating'],
        supplements: ['Inositol'],
        note: 'Long afternoon flare.',
        checkedInAt: '2026-05-01T18:48:00.000Z',
        updatedAt: '2026-05-01T18:48:00.000Z',
      },
      {
        date: '2026-05-02',
        flow: 'medium',
        pain: 4,
        fatigue: 4,
        symptoms: [],
        supplements: [],
        note: 'Legacy entry without checkedInAt.',
        updatedAt: '2026-05-02T12:00:00.000Z',
      },
    ]

    const serialized = serializeBackup(logs, {
      ...DEFAULT_SETTINGS,
      customSymptoms: ['Jaw Tension'],
      patientHeader: { name: 'Maya', ageOrDob: '27', rememberOnDevice: false },
    })

    const result = parseBackupJson(serialized)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.logs).toHaveLength(2)
    expect(result.logs[0].date).toBe('2026-05-01')
    expect(result.logs[0].checkedInAt).toBe('2026-05-01T18:48:00.000Z')
    expect(result.logs[1].checkedInAt).toBeUndefined()
    expect(result.skippedCount).toBe(0)
    expect(result.settings.customSymptoms).toEqual(['Jaw Tension'])
    expect(result.settings.patientHeader).toBeNull()
  })

  it('rejects invalid JSON and wrong schema envelopes', () => {
    expect(parseBackupJson('{broken').ok).toBe(false)
    expect(parseBackupJson(JSON.stringify({ app: 'other', schema: 'v1', logs: [] })).ok).toBe(
      false,
    )
    expect(parseBackupJson(JSON.stringify({ app: 'nula', schema: 'nula_backup_v1' })).ok).toBe(
      false,
    )
  })

  it('skips invalid dates and clamps out-of-range pain/fatigue scores', () => {
    const raw = JSON.stringify({
      app: 'nula',
      schema: 'nula_backup_v1',
      exportedAt: '2026-05-02T00:00:00.000Z',
      logs: [
        { date: '2026-02-31', flow: 'light', pain: 2, fatigue: 2 },
        { date: 'not-a-date', flow: 'heavy', pain: 5, fatigue: 5 },
        {
          date: '2026-05-02',
          flow: 'invalid-flow',
          pain: 19,
          fatigue: -4,
          symptoms: ['Bloating', 'Bloating', '  '],
          checkedInAt: 'not-a-timestamp',
        },
      ],
    })

    const result = parseBackupJson(raw)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.skippedCount).toBe(2)
    expect(result.logs).toHaveLength(1)
    expect(result.logs[0].flow).toBe('none')
    expect(result.logs[0].pain).toBe(10)
    expect(result.logs[0].fatigue).toBe(0)
    expect(result.logs[0].symptoms).toEqual(['Bloating'])
    expect(result.logs[0].checkedInAt).toBeUndefined()
  })
})
