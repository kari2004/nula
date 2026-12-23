import { FLOW_LEVELS } from '../types/nula'
import type {
  AppSettings,
  BackupEnvelope,
  DailyLog,
  DoctorQuestion,
  FlowLevel,
  PatientHeader,
  ThemeMode,
} from '../types/nula'
import { isValidDateKey, todayKey } from './dates'

const FLOW_SET = new Set<string>(FLOW_LEVELS)

function clampScore(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(10, Math.round(value)))
}

function sanitizeStringArray(value: unknown, maxItems = 60, maxLen = 64): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim().slice(0, maxLen)
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    out.push(trimmed)
    if (out.length >= maxItems) break
  }
  return out
}

function sanitizeQuestions(value: unknown): DoctorQuestion[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out: DoctorQuestion[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 280) : ''
    if (!text) continue
    const id =
      typeof rec.id === 'string' && rec.id.trim().length > 0
        ? rec.id.trim().slice(0, 64)
        : `q-${out.length + 1}`
    out.push({ id, text, checked: Boolean(rec.checked) })
  }
  return out
}

function sanitizePatientHeader(value: unknown): PatientHeader | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== 'object') return undefined
  const rec = value as Record<string, unknown>
  const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 120) : ''
  const ageOrDob = typeof rec.ageOrDob === 'string' ? rec.ageOrDob.trim().slice(0, 60) : ''
  return {
    name,
    ageOrDob,
    rememberOnDevice: Boolean(rec.rememberOnDevice),
  }
}

export function buildBackupEnvelope(logs: DailyLog[], settings: AppSettings): BackupEnvelope {
  return {
    app: 'nula',
    schema: 'nula_backup_v1',
    exportedAt: new Date().toISOString(),
    logs: [...logs].sort((a, b) => a.date.localeCompare(b.date)),
    settings: {
      theme: settings.theme,
      customSymptoms: settings.customSymptoms,
      customSupplements: settings.customSupplements,
      doctorQuestions: settings.doctorQuestions,
      patientHeader: settings.patientHeader?.rememberOnDevice ? settings.patientHeader : null,
    },
  }
}

export function serializeBackup(logs: DailyLog[], settings: AppSettings): string {
  return JSON.stringify(buildBackupEnvelope(logs, settings), null, 2)
}

export type BackupShareOutcome = 'shared' | 'downloaded' | 'cancelled'

export interface ShareBackupDeps {
  canShare?: (data: { files: File[] }) => boolean
  share?: (data: { files: File[]; title: string }) => Promise<void>
  downloadFile?: (file: File) => void
}

function triggerFileDownload(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1200)
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  return (error as { name?: unknown }).name === 'AbortError'
}

/**
 * Exports a `.json` backup via native Web Share API when supported (`canShare`),
 * ignores `AbortError` when the user cancels the share sheet (never double-downloading),
 * and falls back cleanly to a standard file download otherwise.
 */
export async function shareOrDownloadBackup(
  logs: DailyLog[],
  settings: AppSettings,
  filename: string = `nula-vault-backup-${todayKey()}.json`,
  deps?: ShareBackupDeps,
): Promise<BackupShareOutcome> {
  const json = serializeBackup(logs, settings)
  const file = new File([json], filename, { type: 'application/json' })

  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          canShare?: (data: { files: File[] }) => boolean
          share?: (data: { files: File[]; title: string }) => Promise<void>
        })
      : undefined

  const canShareFn = deps?.canShare ?? nav?.canShare?.bind(nav)
  const shareFn = deps?.share ?? nav?.share?.bind(nav)
  const downloadFn = deps?.downloadFile ?? triggerFileDownload

  if (canShareFn && shareFn) {
    let supported = false
    try {
      supported = Boolean(canShareFn({ files: [file] }))
    } catch {
      supported = false
    }

    if (supported) {
      try {
        await shareFn({ files: [file], title: 'Nula Diary Backup' })
        return 'shared'
      } catch (err) {
        if (isAbortError(err)) {
          return 'cancelled'
        }
        // Non-abort share error -> fall back cleanly to standard file download
      }
    }
  }

  downloadFn(file)
  return 'downloaded'
}

export type BackupParseResult =
  | {
      ok: true
      logs: DailyLog[]
      skippedCount: number
      settings: BackupEnvelope['settings']
      exportedAt: string | null
    }
  | {
      ok: false
      error: string
    }

export function parseBackupJson(raw: string): BackupParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup file structure is unrecognized.' }
  }

  const root = parsed as Record<string, unknown>
  if (root.schema !== 'nula_backup_v1' || root.app !== 'nula') {
    return {
      ok: false,
      error: 'Expected a Nula backup file (schema "nula_backup_v1").',
    }
  }

  if (!Array.isArray(root.logs)) {
    return { ok: false, error: 'Backup file is missing a logs array.' }
  }

  const validLogs: DailyLog[] = []
  let skippedCount = 0

  for (const entry of root.logs) {
    if (!entry || typeof entry !== 'object') {
      skippedCount++
      continue
    }
    const rec = entry as Record<string, unknown>
    if (typeof rec.date !== 'string' || !isValidDateKey(rec.date)) {
      skippedCount++
      continue
    }
    const flow: FlowLevel =
      typeof rec.flow === 'string' && FLOW_SET.has(rec.flow) ? (rec.flow as FlowLevel) : 'none'
    const isCycleStart =
      typeof rec.isCycleStart === 'boolean' ? rec.isCycleStart : undefined
    const note = typeof rec.note === 'string' ? rec.note.slice(0, 2000) : ''
    const checkedInAt =
      typeof rec.checkedInAt === 'string' &&
      rec.checkedInAt.trim().length > 0 &&
      !Number.isNaN(Date.parse(rec.checkedInAt))
        ? rec.checkedInAt
        : undefined
    const updatedAt =
      typeof rec.updatedAt === 'string' && rec.updatedAt.length > 0
        ? rec.updatedAt
        : new Date().toISOString()

    validLogs.push({
      date: rec.date,
      flow,
      ...(isCycleStart !== undefined ? { isCycleStart } : {}),
      pain: clampScore(rec.pain),
      fatigue: clampScore(rec.fatigue),
      symptoms: sanitizeStringArray(rec.symptoms),
      supplements: sanitizeStringArray(rec.supplements),
      note,
      ...(checkedInAt !== undefined ? { checkedInAt } : {}),
      ...(rec.isDemo === true ? { isDemo: true } : {}),
      updatedAt,
    })
  }

  const rawSettings =
    root.settings && typeof root.settings === 'object'
      ? (root.settings as Record<string, unknown>)
      : {}

  const theme: ThemeMode | undefined =
    rawSettings.theme === 'light' || rawSettings.theme === 'dark'
      ? rawSettings.theme
      : undefined

  const doctorQuestions = sanitizeQuestions(rawSettings.doctorQuestions)
  const patientHeader = sanitizePatientHeader(rawSettings.patientHeader)

  return {
    ok: true,
    logs: validLogs,
    skippedCount,
    settings: {
      ...(theme ? { theme } : {}),
      customSymptoms: sanitizeStringArray(rawSettings.customSymptoms),
      customSupplements: sanitizeStringArray(rawSettings.customSupplements),
      ...(doctorQuestions ? { doctorQuestions } : {}),
      ...(patientHeader !== undefined ? { patientHeader } : {}),
    },
    exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : null,
  }
}
