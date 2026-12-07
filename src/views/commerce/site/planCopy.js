import Vue from 'vue'
import request from '@/utils/request'
import { plans as basePlans, compareGroups as baseGroups } from './content'

// Plan card text and the comparison table come from the published version in commerce.plan_copy,
// edited in the operations console (tab "Mô tả gói", one person proposes, another publishes).
// content.js keeps the structural fields (key, icon, slug, unit noun, consult) and the text of version 1,
// which is shown until the request answers or when it fails.

export function linkText(audience) {
  return 'Xem giải pháp cho ' + audience.charAt(0).toLocaleLowerCase('vi') + audience.slice(1)
}

export function mergePlans(copyPlans) {
  return basePlans.map(base => {
    const copy = (copyPlans || []).find(item => item.key === base.key)
    const plan = copy ? { ...base, audience: copy.audience, desc: copy.desc, features: copy.features } : { ...base }
    return { ...plan, link: linkText(plan.audience) }
  })
}

export const planCopy = Vue.observable({ plans: mergePlans(null), groups: baseGroups, version: null })

export function applyPlanCopy(data) {
  if (!data || !data.content) return
  planCopy.plans = mergePlans(data.content.plans)
  planCopy.groups = data.content.groups
  planCopy.version = data.version
}

let pending = null
export function loadPlanCopy() {
  if (!pending) {
    pending = request.get('/commerce/plan-copy', { localErrors: true })
      .then(data => { applyPlanCopy(data); return data })
      .catch(() => { pending = null; return null })
  }
  return pending
}

export function resetPlanCopy() {
  pending = null
  planCopy.plans = mergePlans(null)
  planCopy.groups = baseGroups
  planCopy.version = null
}

// Editable copy of the current text, in the shape the server stores.
export function contentOf(plans, groups) {
  return JSON.parse(JSON.stringify({
    plans: plans.map(p => ({ key: p.key, audience: p.audience, desc: p.desc, features: p.features })),
    groups
  }))
}
