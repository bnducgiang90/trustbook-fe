// Isolated sample workspace context management (FEAT-BA-1712 · DT04).
// Keeps sample mode strictly separate from real MST/year, triggers registerWorkGuard before switching,
// cancels stale requests, and clears caches so sample and real data never mix.
import { mayLeaveWork } from '@/views/portal/voucher-session'
import { enterTrialSample } from './trial-policy'

const STORAGE_KEY = 'tb-sample-context'
const activeControllers = new Set()

export function registerContextRequest(cancelFn) {
  if (typeof cancelFn === 'function') activeControllers.add(cancelFn)
  return () => activeControllers.delete(cancelFn)
}

export function cancelPendingContextRequests() {
  for (const cancel of Array.from(activeControllers)) {
    try { cancel('context_switched') } catch { /* ignore */ }
  }
  activeControllers.clear()
}

export function getSampleContext() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !(parsed.token || parsed.sampleId)) return null
    if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
      sessionStorage.removeItem(STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function getSampleHeaderToken() {
  const ctx = getSampleContext()
  return ctx ? String(ctx.token || ctx.sampleId || '') : ''
}

export function isSampleMode() {
  return Boolean(getSampleContext())
}

export function setSampleContext(ctx) {
  if (!ctx || !(ctx.token || ctx.sampleId)) {
    sessionStorage.removeItem(STORAGE_KEY)
    return null
  }
  const stored = {
    workspaceId: String(ctx.workspaceId || ''),
    sampleId: String(ctx.sampleId || ctx.token || ''),
    token: String(ctx.token || ctx.sampleId || ''),
    plan: String(ctx.plan || ''),
    expiresAt: ctx.expiresAt || null
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  return stored
}

export function clearSampleContext() {
  sessionStorage.removeItem(STORAGE_KEY)
}

/**
 * Switches between real workspace and isolated sample workspace.
 * 1. Invokes registerWorkGuard via mayLeaveWork() so unsaved drafts are never silently lost.
 * 2. Cancels in-flight requests from the previous context.
 * 3. Clears caller-provided caches.
 * 4. Calls POST /commerce/workspaces/{wid}/trial/sample when entering sample mode, or clears sample context when returning to real mode.
 */
export async function switchSampleMode({ toSample, workspaceId, clearCaches, requestId } = {}) {
  const allowed = await mayLeaveWork({ sampleMode: Boolean(toSample) })
  if (!allowed) return { switched: false, cancelledByGuard: true }

  cancelPendingContextRequests()
  if (typeof clearCaches === 'function') clearCaches()

  if (!toSample) {
    clearSampleContext()
    return { switched: true, mode: 'real', context: null }
  }

  const res = await enterTrialSample(workspaceId, { requestId })
  const token = res && (res.token || res.sessionToken || res.sampleToken || res.sampleId || res.sample_id || res.id)
  const ctx = setSampleContext({
    workspaceId,
    sampleId: (res && (res.sampleId || res.sample_id || res.id)) || token,
    token,
    plan: (res && res.plan) || '',
    expiresAt: (res && (res.expiresAt || res.expires_at)) || null
  })
  return { switched: true, mode: 'sample', context: ctx, raw: res }
}
