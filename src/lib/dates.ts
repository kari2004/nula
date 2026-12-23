const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_RE.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const d = new Date(year, month - 1, day)
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDateKey(key: string): Date {
  const match = DATE_KEY_RE.exec(key)
  if (!match) {
    throw new Error(`Invalid date key: ${key}`)
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

export function todayKey(now: Date = new Date()): string {
  return formatDateKey(now)
}

export function addDays(key: string, delta: number): string {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + delta)
  return formatDateKey(d)
}

/** Returns signed integer days (b - a) using UTC midnight to avoid DST drift. */
export function diffDays(aKey: string, bKey: string): number {
  const a = parseDateKey(aKey)
  const b = parseDateKey(bKey)
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((utcB - utcA) / 86_400_000)
}

export function formatShortDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatMediumDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDisplayDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export function formatWeekdayShort(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString('en-US', { weekday: 'short' })
}

export function getDayNumber(key: string): number {
  return parseDateKey(key).getDate()
}

export function getRecentDateKeys(anchorKey: string, count: number): string[] {
  const keys: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    keys.push(addDays(anchorKey, -i))
  }
  return keys
}

export function getGreeting(hour: number = new Date().getHours()): string {
  if (hour < 5) return 'Quiet hours — be gentle with yourself'
  if (hour < 12) return 'Good morning — take today softly'
  if (hour < 17) return 'Good afternoon — a quick pause for you'
  return 'Good evening — take it slow today'
}

export function isIsoDateInRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
