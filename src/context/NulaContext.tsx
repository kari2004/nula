import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { hasMeaningfulLog } from '../lib/analytics'
import { todayKey } from '../lib/dates'
import {
  bulkPutLogs,
  clearDemoLogs,
  deleteLog,
  estimateVaultBytes,
  getAllLogs,
  getAllSettings,
  putLog,
  requestPersistentStorage,
  setSetting,
  wipeVault,
} from '../lib/db'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
import { generatePcosDemoLogs } from '../lib/demo'
import { DEFAULT_SETTINGS } from '../types/nula'
import type {
  AppSettings,
  DailyLog,
  DoctorQuestion,
  NavTab,
  PatientHeader,
  PinConfig,
  ThemeMode,
} from '../types/nula'
import { NulaContext } from './nulaContextDef'
import type { NulaContextValue, SaveStatus, ToastMessage } from './nulaContextDef'

function makeEmptyDraft(date: string): DailyLog {
  return {
    date,
    flow: 'none',
    pain: 0,
    fatigue: 0,
    symptoms: [],
    supplements: [],
    note: '',
    updatedAt: '',
  }
}

export function NulaProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [activeTab, setActiveTab] = useState<NavTab>('today')
  const [selectedDate, setSelectedDate] = useState<string>(() => todayKey())
  const [privacyBlur, setPrivacyBlur] = useState(false)
  const [isLocked, setIsLocked] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [vaultBytes, setVaultBytes] = useState(0)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [sessionPatientHeader, setSessionPatientHeader] = useState<PatientHeader>({
    name: '',
    ageOrDob: '',
    rememberOnDevice: false,
  })
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  )

  const toastTimerRef = useRef<number | null>(null)
  const saveTimersRef = useRef<Map<string, number>>(new Map())
  const savedIdleTimerRef = useRef<number | null>(null)

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'blush') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
      }
      setToast({ id: Date.now(), text, tone })
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null)
      }, 3400)
    },
    [],
  )

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToast(null)
  }, [])

  // Initial load from IndexedDB (nula_vault_v1)
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [storedLogs, storedSettings] = await Promise.all([getAllLogs(), getAllSettings()])
        if (cancelled) return
        const mergedSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...storedSettings,
          customSymptoms: storedSettings.customSymptoms ?? [],
          customSupplements: storedSettings.customSupplements ?? [],
          doctorQuestions: storedSettings.doctorQuestions ?? DEFAULT_SETTINGS.doctorQuestions,
          pin: storedSettings.pin ?? null,
          patientHeader: storedSettings.patientHeader ?? null,
          demoActive: storedLogs.some((l) => l.isDemo) || Boolean(storedSettings.demoActive),
          dismissedInAppBanner: Boolean(storedSettings.dismissedInAppBanner),
          dismissedSafeCard: Boolean(storedSettings.dismissedSafeCard),
        }
        setLogs(storedLogs)
        setSettings(mergedSettings)
        if (mergedSettings.patientHeader?.rememberOnDevice) {
          setSessionPatientHeader(mergedSettings.patientHeader)
        }
        if (mergedSettings.pin) {
          setIsLocked(true)
        }
        const bytes = await estimateVaultBytes(storedLogs, mergedSettings)
        if (!cancelled) setVaultBytes(bytes)
        void requestPersistentStorage()
      } catch {
        // Fallback smoothly in memory if storage is blocked
      } finally {
        if (!cancelled) setReady(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  // Capture Chrome/Android beforeinstallprompt for 1-tap Home Screen install
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPromptEvent(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstallPromptEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  // Sync theme to document root & meta theme-color
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#190E14' : '#FFF1F5')
    }
  }, [settings.theme])

  // Update estimated vault size whenever logs/settings change after mount
  useEffect(() => {
    if (!ready) return
    let active = true
    void estimateVaultBytes(logs, settings).then((bytes) => {
      if (active) setVaultBytes(bytes)
    })
    return () => {
      active = false
    }
  }, [logs, settings, ready])

  // Cleanup pending timers on unmount
  useEffect(() => {
    const timers = saveTimersRef.current
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (savedIdleTimerRef.current) window.clearTimeout(savedIdleTimerRef.current)
      timers.forEach((id) => window.clearTimeout(id))
      timers.clear()
    }
  }, [])

  const logsByDate = useMemo(() => {
    const map = new Map<string, DailyLog>()
    for (const log of logs) map.set(log.date, log)
    return map
  }, [logs])

  const getLogOrDraft = useCallback(
    (date: string): DailyLog => logsByDate.get(date) ?? makeEmptyDraft(date),
    [logsByDate],
  )

  const upsertLog = useCallback(
    (date: string, patch: Partial<Omit<DailyLog, 'date' | 'updatedAt'>>) => {
      setSaveStatus('saving')
      let nextLog: DailyLog | null = null

      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.date === date)
        const base = idx >= 0 ? prev[idx] : makeEmptyDraft(date)
        const nowMs = Date.now()
        const prevCheckedMs = base.checkedInAt ? Date.parse(base.checkedInAt) : 0
        const updatedAt = new Date(
          prevCheckedMs > 0 && nowMs <= prevCheckedMs ? prevCheckedMs + 1 : nowMs,
        ).toISOString()
        const updated: DailyLog = {
          ...base,
          ...patch,
          date,
          // Editing a demo entry turns it into a personal entry so clearing demo keeps user edits
          isDemo: patch.isDemo !== undefined ? patch.isDemo : false,
          updatedAt,
        }
        nextLog = updated

        if (!hasMeaningfulLog(updated) && updated.isCycleStart !== false) {
          if (idx < 0) return prev
          const copy = [...prev]
          copy.splice(idx, 1)
          return copy
        }

        if (idx >= 0) {
          const copy = [...prev]
          copy[idx] = updated
          return copy
        }
        return [...prev, updated].sort((a, b) => a.date.localeCompare(b.date))
      })

      const prevTimer = saveTimersRef.current.get(date)
      if (prevTimer) window.clearTimeout(prevTimer)

      const timerId = window.setTimeout(() => {
        saveTimersRef.current.delete(date)
        if (!nextLog) return
        const toPersist = nextLog
        const action =
          !hasMeaningfulLog(toPersist) && toPersist.isCycleStart !== false
            ? deleteLog(date)
            : putLog(toPersist)

        void action
          .then(() => {
            setSaveStatus('saved')
            if (savedIdleTimerRef.current) window.clearTimeout(savedIdleTimerRef.current)
            savedIdleTimerRef.current = window.setTimeout(() => setSaveStatus('idle'), 2600)
          })
          .catch(() => {
            setSaveStatus('idle')
          })
      }, 240)

      saveTimersRef.current.set(date, timerId)
    },
    [],
  )

  const checkInLog = useCallback(
    async (date: string): Promise<DailyLog> => {
      const prevTimer = saveTimersRef.current.get(date)
      if (prevTimer) {
        window.clearTimeout(prevTimer)
        saveTimersRef.current.delete(date)
      }

      setSaveStatus('saving')
      const nowIso = new Date().toISOString()
      const existing = logsByDate.get(date) ?? makeEmptyDraft(date)
      const isUpdate = Boolean(existing.checkedInAt)
      const saved: DailyLog = {
        ...existing,
        date,
        checkedInAt: nowIso,
        updatedAt: nowIso,
        isDemo: false,
      }

      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.date === date)
        if (idx >= 0) {
          const copy = [...prev]
          copy[idx] = saved
          return copy
        }
        return [...prev, saved].sort((a, b) => a.date.localeCompare(b.date))
      })

      try {
        await putLog(saved)
        void requestPersistentStorage()
        setSaveStatus('saved')
        if (savedIdleTimerRef.current) window.clearTimeout(savedIdleTimerRef.current)
        savedIdleTimerRef.current = window.setTimeout(() => setSaveStatus('idle'), 2600)
        showToast(
          isUpdate
            ? 'Check-in updated safely on your device'
            : 'Check-in saved on your device — take it easy',
          'sage',
        )
      } catch {
        setSaveStatus('idle')
        showToast('Could not save right now — please try again.', 'peach')
      }

      return saved
    },
    [logsByDate, showToast],
  )

  const setTheme = useCallback(async (theme: ThemeMode) => {
    setSettings((prev) => ({ ...prev, theme }))
    await setSetting('theme', theme)
  }, [])

  const addCustomSymptom = useCallback(
    async (raw: string) => {
      const label = raw.trim().slice(0, 32)
      if (!label) return
      let added = false
      setSettings((prev) => {
        if (prev.customSymptoms.some((s) => s.toLowerCase() === label.toLowerCase())) {
          return prev
        }
        added = true
        const next = [...prev.customSymptoms, label]
        void setSetting('customSymptoms', next)
        return { ...prev, customSymptoms: next }
      })
      if (added) showToast(`Added "${label}" to your symptoms`)
    },
    [showToast],
  )

  const addCustomSupplement = useCallback(
    async (raw: string) => {
      const label = raw.trim().slice(0, 32)
      if (!label) return
      let added = false
      setSettings((prev) => {
        if (prev.customSupplements.some((s) => s.toLowerCase() === label.toLowerCase())) {
          return prev
        }
        added = true
        const next = [...prev.customSupplements, label]
        void setSetting('customSupplements', next)
        return { ...prev, customSupplements: next }
      })
      if (added) showToast(`Added "${label}" to your meds`)
    },
    [showToast],
  )

  const updateDoctorQuestions = useCallback(async (questions: DoctorQuestion[]) => {
    setSettings((prev) => ({ ...prev, doctorQuestions: questions }))
    await setSetting('doctorQuestions', questions)
  }, [])

  const updatePatientHeader = useCallback(async (header: PatientHeader) => {
    setSessionPatientHeader(header)
    if (header.rememberOnDevice) {
      setSettings((prev) => ({ ...prev, patientHeader: header }))
      await setSetting('patientHeader', header)
    } else {
      setSettings((prev) => ({ ...prev, patientHeader: null }))
      await setSetting('patientHeader', null)
    }
  }, [])

  const markPdfExported = useCallback(async () => {
    setSettings((prev) => ({ ...prev, hasExportedPdfOnce: true }))
    await setSetting('hasExportedPdfOnce', true)
  }, [])

  const savePin = useCallback(
    async (pin: PinConfig | null) => {
      setSettings((prev) => ({ ...prev, pin }))
      await setSetting('pin', pin)
      if (!pin) setIsLocked(false)
      showToast(pin ? 'Local 4-digit PIN enabled' : 'Local PIN removed', 'sage')
    },
    [showToast],
  )

  const promptInstallApp = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    if (!installPromptEvent) return 'unavailable'
    try {
      await installPromptEvent.prompt()
      const choice = await installPromptEvent.userChoice
      setInstallPromptEvent(null)
      if (choice.outcome === 'accepted') {
        showToast('Nula added to your Home Screen', 'sage')
      }
      return choice.outcome
    } catch {
      return 'unavailable'
    }
  }, [installPromptEvent, showToast])

  const dismissInAppBanner = useCallback(async () => {
    setSettings((prev) => ({ ...prev, dismissedInAppBanner: true }))
    await setSetting('dismissedInAppBanner', true)
  }, [])

  const dismissSafeCard = useCallback(async () => {
    setSettings((prev) => ({ ...prev, dismissedSafeCard: true }))
    await setSetting('dismissedSafeCard', true)
  }, [])

  const loadDemoData = useCallback(async () => {
    const demoLogs = generatePcosDemoLogs(todayKey())
    await bulkPutLogs(demoLogs)
    const allLogs = await getAllLogs()
    setLogs(allLogs)
    setSettings((prev) => ({ ...prev, demoActive: true }))
    await setSetting('demoActive', true)
    setSelectedDate(todayKey())
    showToast('Loaded sample dataset (3 cycle gaps: 44d, 29d, 51d)', 'sage')
  }, [showToast])

  const clearDemoData = useCallback(async () => {
    const removed = await clearDemoLogs()
    const remaining = await getAllLogs()
    setLogs(remaining)
    setSettings((prev) => ({ ...prev, demoActive: false }))
    await setSetting('demoActive', false)
    showToast(
      removed > 0 ? `Cleared ${removed} sample entries` : 'No sample entries to clear',
      'blush',
    )
  }, [showToast])

  const importBackupLogs = useCallback(
    async (
      incomingLogs: DailyLog[],
      settingsPatch: Partial<AppSettings>,
      mode: 'merge' | 'replace',
    ) => {
      if (mode === 'replace') {
        await wipeVault()
      }
      if (incomingLogs.length > 0) {
        await bulkPutLogs(incomingLogs)
      }
      const nextSettings: AppSettings = {
        ...settings,
        ...settingsPatch,
        demoActive:
          mode === 'replace'
            ? incomingLogs.some((l) => l.isDemo)
            : settings.demoActive || incomingLogs.some((l) => l.isDemo),
      }
      // Persist merged settings
      await Promise.all([
        setSetting('theme', nextSettings.theme),
        setSetting('customSymptoms', nextSettings.customSymptoms),
        setSetting('customSupplements', nextSettings.customSupplements),
        setSetting('doctorQuestions', nextSettings.doctorQuestions),
        setSetting('patientHeader', nextSettings.patientHeader),
        setSetting('demoActive', nextSettings.demoActive),
        setSetting('hasExportedPdfOnce', nextSettings.hasExportedPdfOnce),
        setSetting('pin', nextSettings.pin),
      ])

      const allLogs = await getAllLogs()
      setLogs(allLogs)
      setSettings(nextSettings)
      if (nextSettings.patientHeader?.rememberOnDevice) {
        setSessionPatientHeader(nextSettings.patientHeader)
      }
      showToast(`Restored ${incomingLogs.length} entries safely to your vault`, 'sage')
    },
    [settings, showToast],
  )

  const wipeAllData = useCallback(async () => {
    await wipeVault()
    setLogs([])
    setSettings(DEFAULT_SETTINGS)
    setSessionPatientHeader({ name: '', ageOrDob: '', rememberOnDevice: false })
    setIsLocked(false)
    setSelectedDate(todayKey())
    setSaveStatus('idle')
    showToast('All local data permanently wiped from this device', 'peach')
  }, [showToast])

  const togglePrivacyBlur = useCallback(() => setPrivacyBlur((v) => !v), [])
  const unlockApp = useCallback(() => setIsLocked(false), [])
  const lockNow = useCallback(() => {
    if (settings.pin) setIsLocked(true)
  }, [settings.pin])

  const value = useMemo<NulaContextValue>(
    () => ({
      ready,
      logs,
      logsByDate,
      settings,
      activeTab,
      setActiveTab,
      selectedDate,
      setSelectedDate,
      privacyBlur,
      togglePrivacyBlur,
      isLocked,
      unlockApp,
      lockNow,
      saveStatus,
      vaultBytes,
      toast,
      showToast,
      dismissToast,
      sessionPatientHeader,
      updatePatientHeader,
      canPromptInstall: Boolean(installPromptEvent),
      promptInstallApp,
      dismissInAppBanner,
      dismissSafeCard,
      upsertLog,
      checkInLog,
      getLogOrDraft,
      setTheme,
      addCustomSymptom,
      addCustomSupplement,
      updateDoctorQuestions,
      markPdfExported,
      savePin,
      loadDemoData,
      clearDemoData,
      importBackupLogs,
      wipeAllData,
    }),
    [
      ready,
      logs,
      logsByDate,
      settings,
      activeTab,
      selectedDate,
      privacyBlur,
      togglePrivacyBlur,
      isLocked,
      unlockApp,
      lockNow,
      saveStatus,
      vaultBytes,
      toast,
      showToast,
      dismissToast,
      sessionPatientHeader,
      updatePatientHeader,
      installPromptEvent,
      promptInstallApp,
      dismissInAppBanner,
      dismissSafeCard,
      upsertLog,
      checkInLog,
      getLogOrDraft,
      setTheme,
      addCustomSymptom,
      addCustomSupplement,
      updateDoctorQuestions,
      markPdfExported,
      savePin,
      loadDemoData,
      clearDemoData,
      importBackupLogs,
      wipeAllData,
    ],
  )

  return <NulaContext.Provider value={value}>{children}</NulaContext.Provider>
}
