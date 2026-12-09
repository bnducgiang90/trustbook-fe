import Vue from 'vue'
import request from '@/utils/request'

/**
 * Spec P8: the signed-in user's profile, shared by the top bar and the profile page, so a new picture or name
 * shows everywhere at once without reloading. The picture comes through the API with the session cookie and is
 * shown from an object URL.
 */
export const profile = Vue.observable({ data: null, avatarUrl: '', failed: false })

let pending = null
let shown = ''

export function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[words.length - 1][0]
  return letters.toUpperCase()
}

export function displayName(data) {
  if (!data) return ''
  return data.fullName || data.email || data.username || ''
}

async function picture(data) {
  const version = data && data.avatar ? data.uid + ':' + data.avatar : ''
  if (version === shown) return
  shown = version
  if (profile.avatarUrl) URL.revokeObjectURL(profile.avatarUrl)
  profile.avatarUrl = ''
  if (!version) return
  try {
    const blob = await request.get('/account/avatar/' + encodeURIComponent(data.uid), { params: { v: data.avatar }, responseType: 'blob', localErrors: true, background: true })
    if (shown === version) profile.avatarUrl = URL.createObjectURL(blob)
  } catch (e) {
    shown = ''
  }
}

export function setProfile(data) {
  profile.data = data
  profile.failed = false
  return picture(data)
}

export function loadProfile(force = false) {
  if (pending && !force) return pending
  pending = request.get('/account/profile', { localErrors: true, background: true })
    .then(data => { setProfile(data); return data })
    .catch(error => { profile.failed = true; pending = null; throw error })
  return pending
}

export function clearProfile() {
  pending = null
  shown = ''
  if (profile.avatarUrl) URL.revokeObjectURL(profile.avatarUrl)
  profile.avatarUrl = ''
  profile.data = null
}
