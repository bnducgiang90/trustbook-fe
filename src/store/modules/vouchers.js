// Voucher kind catalog, menu counts and unit settings (FEAT-VOUCHER-ENTRY-01).
// Everything belongs to one account, unit and working year and is dropped when any of them changes.
import request from '@/utils/request'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext } from '@/views/portal/voucher-session'

const empty = () => ({ scope: '', kinds: [], kindsFailed: false, counts: {}, filter: null, setting: null, warnings: null })
// Background reads never show the global error message and never take over an editor's expired session.
const quiet = { localErrors: true, background: true, preserveEditor: true }
let countRequest = 0

function enter(state, commit) {
  const scope = JSON.stringify(voucherContext())
  if (scope !== state.scope) commit('reset', scope)
  return scope
}

export default {
  namespaced: true,
  state: empty,
  getters: {
    kinds: state => state.kinds.length ? state.kinds : KINDS
  },
  mutations: {
    reset(state, scope) { Object.assign(state, empty(), { scope }) },
    kinds(state, rows) { state.kinds = rows; state.kindsFailed = false },
    kindsFailed(state) { state.kindsFailed = true },
    counts(state, rows) { state.counts = rows.reduce((all, row) => ({ ...all, [row.kind]: row }), {}) },
    filter(state, filter) { state.filter = filter },
    setting(state, setting) { state.setting = setting },
    // Warnings of the last submit or posting, shown on the review screen.
    warnings(state, value) { state.warnings = value }
  },
  actions: {
    async loadKinds({ state, commit }, force) {
      const scope = enter(state, commit)
      if (state.kinds.length && !force) return
      try {
        const data = await request.get('/portal/voucher_kinds', quiet)
        if (state.scope === scope) commit('kinds', data.rows || [])
      } catch {
        if (state.scope === scope) commit('kindsFailed')
      }
    },
    // The counts follow the filter of the open list screen; elsewhere they cover the whole working year.
    async loadCounts({ state, commit }) {
      const scope = enter(state, commit)
      const sequence = ++countRequest
      let rows = []
      try {
        rows = (await request.get('/portal/voucher_counts', { ...quiet, params: { ...state.filter }})).rows || []
      } catch {
        // The menu works without numbers.
      }
      if (sequence === countRequest && state.scope === scope) commit('counts', rows)
    },
    setListFilter({ state, commit, dispatch }, filter) {
      enter(state, commit)
      commit('filter', filter)
      return dispatch('loadCounts')
    },
    async loadSetting({ state, commit }, force) {
      const scope = enter(state, commit)
      if (state.setting && !force) return state.setting
      try {
        const setting = await request.get('/portal/settings/vouchers', quiet)
        if (state.scope === scope && setting && setting.numbering) commit('setting', setting)
      } catch {
        // Screens fall back to the defaults: number on approval, warn on overstock, pending invoices off.
      }
      return state.setting
    }
  }
}
