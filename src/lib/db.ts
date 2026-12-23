import { openDB } from 'idb'
import type { DBSchema, IDBPDatabase } from 'idb'
import type { AppSettings, DailyLog } from '../types/nula'

export const DB_NAME = 'nula_vault_v1'
export const DB_VERSION = 1

interface SettingRecord {
  key: string
  value: unknown
}

interface NulaDB extends DBSchema {
  logs: {
    key: string
    value: DailyLog
  }
  settings: {
    key: string
    value: SettingRecord
  }
}

let dbPromise: Promise<IDBPDatabase<NulaDB>> | null = null

export function getDB(): Promise<IDBPDatabase<NulaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<NulaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('logs')) {
          db.createObjectStore('logs', { keyPath: 'date' })
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' })
        }
      },
    })
  }
  return dbPromise
}

export async function getAllLogs(): Promise<DailyLog[]> {
  const db = await getDB()
  const logs = await db.getAll('logs')
  return logs.sort((a, b) => a.date.localeCompare(b.date))
}

export async function putLog(log: DailyLog): Promise<void> {
  const db = await getDB()
  await db.put('logs', log)
}

export async function deleteLog(date: string): Promise<void> {
  const db = await getDB()
  await db.delete('logs', date)
}

export async function bulkPutLogs(logs: DailyLog[]): Promise<void> {
  const db = await getDB()
  const tx = db.transaction('logs', 'readwrite')
  for (const log of logs) {
    await tx.store.put(log)
  }
  await tx.done
}

export async function clearDemoLogs(): Promise<number> {
  const db = await getDB()
  const all = await db.getAll('logs')
  const demoDates = all.filter((l) => l.isDemo).map((l) => l.date)
  if (demoDates.length === 0) return 0
  const tx = db.transaction('logs', 'readwrite')
  for (const date of demoDates) {
    await tx.store.delete(date)
  }
  await tx.done
  return demoDates.length
}

export async function getSetting<K extends keyof AppSettings>(
  key: K,
): Promise<AppSettings[K] | undefined> {
  const db = await getDB()
  const row = await db.get('settings', key)
  return row?.value as AppSettings[K] | undefined
}

export async function getAllSettings(): Promise<Partial<AppSettings>> {
  const db = await getDB()
  const rows = await db.getAll('settings')
  const out: Record<string, unknown> = {}
  for (const row of rows) {
    out[row.key] = row.value
  }
  return out as Partial<AppSettings>
}

export async function setSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K],
): Promise<void> {
  const db = await getDB()
  await db.put('settings', { key, value })
}

export async function wipeVault(): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(['logs', 'settings'], 'readwrite')
  await tx.objectStore('logs').clear()
  await tx.objectStore('settings').clear()
  await tx.done
}

export async function estimateVaultBytes(logs: DailyLog[], settings: AppSettings): Promise<number> {
  const payload = JSON.stringify({ logs, settings })
  return new TextEncoder().encode(payload).byteLength
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Safely asks the browser for persistent storage so IndexedDB is less likely
 * to be evicted under storage pressure. Never throws on unsupported browsers.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.persist !== 'function'
    ) {
      return false
    }
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
