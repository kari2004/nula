import type { DailyLog, FlowLevel } from '../types/nula'
import { addDays, todayKey } from './dates'

/**
 * Generates a realistic 128-day PCOS sample dataset ending on `anchorDate`:
 * - 4 cycle starts creating 3 completed irregular gaps:
 *   44 days, 29 days, and 51 days (+ ongoing Cycle Day 5 today).
 * - Rich flares (pain >= 7), pre-bleed symptoms, supplements, and empathetic notes.
 * - Marked `isDemo: true` so "Clear Demo Data" removes only sample entries.
 */
export function generatePcosDemoLogs(anchorDate: string = todayKey()): DailyLog[] {
  // Cycle starts: -128 -> -84 (44d gap) -> -55 (29d gap) -> -4 (51d gap) -> today (Day 5)
  const cycleStarts = [-128, -84, -55, -4]
  const bleedPatterns: FlowLevel[][] = [
    ['light', 'heavy', 'heavy', 'medium', 'light'],
    ['medium', 'heavy', 'heavy', 'medium', 'spotting'],
    ['light', 'medium', 'heavy', 'medium', 'light', 'spotting'],
    ['light', 'heavy', 'heavy', 'medium', 'light'],
  ]

  const notesByOffset = new Map<number, string>([
    [-127, 'Strong lower pelvic cramps overnight. Heat pad and ginger tea helped me rest a bit.'],
    [-108, 'Long gap between periods starting to feel noticeable. Bloating peaked after dinner.'],
    [-90, 'Jawline acne flare and restless sleep all week. Craving sweets late at night.'],
    [-83, 'Period finally arrived after 44 days — intense Day 2 cramps and low energy all morning.'],
    [-82, 'Heavy flow needed changing every ~2 hours for half the day. Took iron with orange juice.'],
    [-60, 'Mild spotting and headache ahead of cycle. Felt anxious before work meeting.'],
    [-54, '29-day turnaround this time! Sharp left-side pelvic pain and foggy focus in afternoon.'],
    [-33, 'Sudden sharp pelvic flare on the right side lasting ~3 hours. Needed to lie down with heat pad.'],
    [-19, 'Energy dipped hard; hair shedding felt heavier in the shower this morning.'],
    [-10, 'Seven days of bloating, sugar cravings, and low mood — felt like period might start soon.'],
    [-3, 'Started after a 51-day stretch! Heavy Day 2 bleed, radiating back pain, and exhaustion.'],
    [-2, 'Deep pelvic cramps easing slightly by evening after magnesium and slow breathing.'],
    [0, 'Flow tapering down to light today. Feeling relieved to bring these patterns to my appointment.'],
  ])

  const logs: DailyLog[] = []
  const nowIso = new Date().toISOString()

  for (let offset = -128; offset <= 0; offset++) {
    const date = addDays(anchorDate, offset)

    // Determine cycle index and day within cycle
    let cycleIdx = 0
    for (let i = 0; i < cycleStarts.length; i++) {
      if (offset >= cycleStarts[i]) cycleIdx = i
    }
    const dayInCycle = offset - cycleStarts[cycleIdx] // 0-based
    const nextStart = cycleStarts[cycleIdx + 1] ?? null
    const daysUntilNext = nextStart !== null ? nextStart - offset : null

    const pattern = bleedPatterns[cycleIdx]
    let flow: FlowLevel = dayInCycle < pattern.length ? pattern[dayInCycle] : 'none'

    // Mid-cycle / pre-bleed occasional spotting (never triggers new cycle)
    if (offset === -100 || offset === -60 || offset === -24 || offset === -11) {
      flow = 'spotting'
    }

    // Pain & fatigue curves
    let pain = 1
    let fatigue = 2
    const symptoms: string[] = []
    const supplements: string[] = ['Inositol', 'Vitamin D']

    // Consistent supplement habits with realistic occasional skips
    if (Math.abs(offset) % 3 !== 1) supplements.push('Magnesium')
    if (offset >= -60 && Math.abs(offset) % 2 === 0) supplements.push('Iron')

    if (dayInCycle === 0) {
      pain = 5
      fatigue = 6
      symptoms.push('Bloating', 'Pelvic Pain', 'Low Mood')
    } else if (dayInCycle === 1) {
      pain = cycleIdx === 3 ? 8 : 7
      fatigue = 8
      symptoms.push('Pelvic Pain', 'Bloating', 'Headache')
    } else if (dayInCycle === 2) {
      pain = cycleIdx === 1 || cycleIdx === 3 ? 8 : 6
      fatigue = 7
      symptoms.push('Pelvic Pain', 'Bloating', 'Brain Fog')
    } else if (dayInCycle === 3) {
      pain = 5
      fatigue = 5
      symptoms.push('Bloating', 'Sugar Cravings')
    } else if (dayInCycle === 4) {
      pain = 3
      fatigue = 4
      symptoms.push('Bloating')
    } else if (daysUntilNext !== null && daysUntilNext <= 7) {
      // Pre-bleed luteal/flare window (-7 to -1 days)
      pain = daysUntilNext <= 2 ? 4 : 2
      fatigue = daysUntilNext <= 3 ? 6 : 5
      symptoms.push('Bloating', 'Sugar Cravings')
      if (daysUntilNext % 2 === 0) symptoms.push('Acne Flare')
      if (daysUntilNext <= 4) symptoms.push('Anxiety')
      if (daysUntilNext === 2 || daysUntilNext === 5) symptoms.push('Insomnia')
    } else if (offset === -33) {
      // Mid-cycle cyst-like pain flare
      pain = 8
      fatigue = 7
      symptoms.push('Pelvic Pain', 'Bloating', 'Anxiety')
    } else if (offset === -108 || offset === -19) {
      pain = 4
      fatigue = 7
      symptoms.push('Bloating', 'Hair Shedding', 'Brain Fog')
    } else {
      // Skip ~35% of calm baseline days so calendar looks authentically human
      const hash = Math.abs((offset * 37 + 13) % 10)
      if (hash <= 3 && !notesByOffset.has(offset)) {
        continue
      }
      pain = hash === 9 ? 3 : hash >= 7 ? 2 : 1
      fatigue = hash >= 8 ? 5 : hash >= 5 ? 3 : 2
      if (hash % 2 === 0) symptoms.push('Acne Flare')
      if (offset < -40 && hash === 4) symptoms.push('Facial Hair')
      if (hash === 7) symptoms.push('Hair Shedding')
      if (hash === 5) symptoms.push('Brain Fog')
      if (hash === 8) symptoms.push('Headache')
      if (hash === 6) symptoms.push('Sugar Cravings')
    }

    const note = notesByOffset.get(offset) ?? ''

    // Override today gently so Today view looks warm and inviting
    if (offset === 0) {
      pain = 4
      fatigue = 5
      symptoms.splice(0, symptoms.length, 'Bloating', 'Brain Fog')
    }

    logs.push({
      date,
      flow,
      pain,
      fatigue,
      symptoms: [...new Set(symptoms)],
      supplements: [...new Set(supplements)],
      note,
      isDemo: true,
      updatedAt: nowIso,
    })
  }

  return logs.sort((a, b) => a.date.localeCompare(b.date))
}
