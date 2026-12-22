<template>
  <main class="tb-page">
    <header class="tb-heading ob-head">
      <div><h1>Số dư đầu kỳ</h1>
        <p class="tb-help">Năm bắt đầu ghi sổ {{ state.firstYear || state.year }}<span v-if="state.openingDate">, ngày nhập số dư {{ day(state.openingDate) }}</span>.</p></div>
      <div class="ob-status" data-testid="opening-status">
        <strong>Năm {{ state.year }}: {{ state.locked ? 'Đã chốt số dư' : 'Đang nhập số dư' }}</strong>
        <span v-if="state.locked">{{ state.lockedBy }}, {{ time(state.lockedAt) }}</span>
      </div>
    </header>
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <p v-if="costNotice" role="status" class="tb-notice" data-testid="opening-cost-notice">{{ costNotice }}</p>
    <p v-if="laterYear" class="tb-notice" data-testid="opening-first-year">Số dư tài khoản năm {{ state.year }} được tính từ số dư ban đầu năm {{ laterYear }} và phát sinh các năm trước. Chỉ cần khai tồn kho cho năm {{ state.year }}.</p>

    <section class="tb-panel ob-check" aria-labelledby="ob-check-title">
      <div class="tb-section"><h2 id="ob-check-title">Kiểm tra trước khi chốt</h2>
        <span v-if="state.manager" class="ob-actions">
          <button v-if="!state.locked" type="button" class="tb-primary" :disabled="busy || state.issues.length > 0 || dirty" @click="lock">Chốt số dư</button>
          <button v-else type="button" class="tb-secondary" :disabled="busy" @click="reopen = true; reason = ''">Mở lại</button>
        </span>
      </div>
      <ul v-if="state.issues.length" class="ob-issues" data-testid="opening-issues"><li v-for="(m, i) in state.issues" :key="i">{{ m }}</li></ul>
      <p v-else class="ob-ok">{{ laterYear ? 'Chốt số dư năm ' + state.year + ' chỉ chốt tồn kho.' : 'Tổng Nợ bằng tổng Có, chi tiết khớp tài khoản tổng hợp.' }}</p>
      <p v-if="!state.manager" class="tb-help ob-pad">Chỉ quản trị đơn vị chốt và mở lại được số dư.</p>
      <p v-if="dirty" class="tb-help ob-pad">Có thay đổi chưa lưu. Lưu trước khi chốt.</p>
    </section>

    <section class="tb-panel">
      <div class="ob-tabs tb-tabbar" role="tablist" aria-label="Loại số dư">
        <button v-for="t in TABS" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key ? 'true' : 'false'" :class="{ 'is-on': tab === t.key }" @click="tab = t.key">{{ t.label }}</button>
      </div>
      <div class="ob-tools">
        <catalog-transfer :key="tab" :catalog="tab" api="/portal/opening/" fixed-mode="update" :can-import="!state.locked && !readOnlyTab" @done="load" />
        <label class="ob-find">Tìm<input v-model.trim="term" type="search" placeholder="Số hiệu, mã hoặc tên"></label>
        <button v-if="!state.locked && (!readOnlyTab || dirty)" type="button" class="tb-primary" :disabled="busy || !dirty" @click="save">Lưu thay đổi</button>
      </div>
      <div class="ob-table-wrap">
        <table class="tb-grid ob-table" :data-testid="'opening-' + tab">
          <thead><tr><th v-for="c in columns" :key="c.key" :class="{ numeric: c.number }">{{ c.label }}</th></tr></thead>
          <tbody>
            <tr v-for="r in shown" :key="rowKey(r)" :class="{ 'ob-parent': tab === 'accounts' && !r.leaf }">
              <td v-for="c in columns" :key="c.key" :class="{ numeric: c.number }">
                <label v-if="c.check" class="ob-confirm">
                  <input
                    type="checkbox"
                    :checked="confirmedValue(r)"
                    :disabled="!editable(r)"
                    :aria-label="c.label + ' ' + rowKey(r)"
                    @change="toggleConfirmed(r, $event.target.checked)"
                  >
                  <span>{{ stockOpeningLabel(r) }}</span>
                </label>
                <input v-else-if="c.edit && editable(r)" :value="draft(r, c.key)" inputmode="decimal" :aria-label="c.label + ' ' + rowKey(r)" class="ob-input" @change="edit(r, c.key, $event.target.value)">
                <template v-else>{{ c.number ? money(r[c.key]) : r[c.key] }}</template>
              </td>
            </tr>
            <tr v-if="!shown.length"><td :colspan="columns.length" class="tb-help">{{ empty }}</td></tr>
          </tbody>
          <tfoot v-if="tab === 'accounts'"><tr><td colspan="2"><strong>Tổng tài khoản chi tiết</strong></td><td class="numeric"><strong>{{ money(total.debit) }}</strong></td><td class="numeric"><strong>{{ money(total.credit) }}</strong></td></tr></tfoot>
        </table>
      </div>
      <p v-if="filtered.length > shown.length" class="tb-help ob-pad">Đang hiện {{ shown.length }} trên {{ filtered.length }} dòng. Dùng ô Tìm để thu hẹp.</p>
    </section>

    <section v-if="state.log.length" class="tb-panel"><div class="tb-section"><h2>Nhật ký chốt số dư</h2></div>
      <ul class="ob-log"><li v-for="(g, i) in state.log" :key="i">{{ time(g.at) }}: {{ g.actor }} {{ g.action === 'lock' ? 'chốt số dư' : 'mở lại số dư' }}<span v-if="g.reason">. Lý do: {{ g.reason }}</span></li></ul>
    </section>

    <el-dialog :visible="reopen" title="Mở lại số dư đầu kỳ" custom-class="tb-dialog" width="480px" @close="reopen = false">
      <form class="tb-editor" @submit.prevent="unlock">
        <p>Sau khi mở lại, số dư sửa được cho tới khi chốt lần sau. Báo cáo dùng số dư đầu kỳ có thể đổi.</p>
        <label>Lý do mở lại<textarea v-model.trim="reason" rows="3" minlength="5" maxlength="500" required /></label>
        <div class="ob-dialog-actions"><button type="button" class="tb-secondary" @click="reopen = false">Hủy</button><button class="tb-primary" :disabled="busy || reason.length < 5">Mở lại</button></div>
      </form>
    </el-dialog>
  </main>
</template>

<script>
import request from '@/utils/request'
import CatalogTransfer from '@/components/CatalogTransfer'
import { saveItemOpening } from './item-warehouse'
import { registerWorkGuard, releaseWorkGuard } from './voucher-session'
import { lockedFirstYear } from '@/utils/opening-year'
const local = { localErrors: true }

export const TABS = [
  { key: 'accounts', label: 'Tài khoản' }, { key: 'details', label: 'Công nợ chi tiết' },
  { key: 'stock', label: 'Tồn kho' }, { key: 'assets', label: 'Tài sản cố định' }
]
const COLUMNS = {
  accounts: [{ key: 'account', label: 'Số hiệu' }, { key: 'name', label: 'Tên tài khoản' },
    { key: 'debit', label: 'Dư Nợ', number: true, edit: true }, { key: 'credit', label: 'Dư Có', number: true, edit: true }],
  details: [{ key: 'account', label: 'Tài khoản' }, { key: 'code', label: 'Mã chi tiết' }, { key: 'name', label: 'Tên chi tiết' },
    { key: 'debit', label: 'Dư Nợ', number: true, edit: true }, { key: 'credit', label: 'Dư Có', number: true, edit: true }],
  stock: [{ key: 'warehouse', label: 'Kho' }, { key: 'code', label: 'Mã vật tư' }, { key: 'name', label: 'Tên vật tư' }, { key: 'account', label: 'Tài khoản' },
    { key: 'quantity', label: 'Số lượng', number: true, edit: true }, { key: 'amount', label: 'Giá trị', number: true, edit: true },
    { key: 'confirmed', label: 'Xác nhận tồn đầu', check: true }],
  assets: [{ key: 'code', label: 'Mã tài sản' }, { key: 'name', label: 'Tên tài sản' }, { key: 'account', label: 'Tài khoản' },
    { key: 'cost', label: 'Nguyên giá', number: true, edit: true }, { key: 'depreciation', label: 'Hao mòn lũy kế', number: true, edit: true }]
}
const EMPTY = { accounts: 'Đơn vị chưa có hệ thống tài khoản.', details: 'Chưa có số dư chi tiết. Nhập từ Excel để thêm công nợ theo đối tượng.',
  stock: 'Chưa có vật tư trong danh mục năm bắt đầu ghi sổ.', assets: 'Chưa có tài sản trong danh mục.' }

/** Reads an amount typed the Vietnamese way (dot thousands, comma decimal) or plain. */
export function parseAmount(text) {
  const s = String(text == null ? '' : text).replace(/\s/g, '')
  if (!s) return 0
  const plain = /^\d+(\.\d+)?$/.test(s) && !/^\d{1,3}(\.\d{3})+$/.test(s) ? s : s.replace(/\./g, '').replace(',', '.')
  const n = Number(plain)
  return Number.isFinite(n) && n >= 0 ? n : NaN
}

// Spec P10 & F-07: opening balances with checks, year-scoped lock by unit manager, and confirmed 0 vs undeclared stock openings.
export default {
  name: 'OpeningBalances',
  components: { CatalogTransfer },
  data() {
    // The link after adding a year opens the stock tab.
    const asked = this.$route && this.$route.query.tab
    return { TABS, tab: TABS.some(t => t.key === asked) ? asked : 'accounts', term: '', busy: false, error: '', costNotice: '', reopen: false, reason: '', changes: {},
      state: { locked: false, manager: false, issues: [], log: [], accounts: [], details: [], stock: [], assets: [], year: '' }}
  },
  computed: {
    columns() { return COLUMNS[this.tab] },
    // FEAT-FISCAL-YEAR-01: after the first book year only the stock tab is entered.
    laterYear() { return lockedFirstYear(this.state) },
    readOnlyTab() { return Boolean(this.laterYear) && this.tab !== 'stock' },
    empty() {
      if (this.laterYear && this.tab === 'details') return 'Chưa có số dư chi tiết.'
      if (this.laterYear && this.tab === 'stock') return 'Chưa có vật tư trong danh mục.'
      return EMPTY[this.tab]
    },
    dirty() { return Object.keys(this.changes).length > 0 },
    filtered() {
      const q = this.term.toLowerCase()
      const rows = this.state[this.tab] || []
      return q ? rows.filter(r => Object.values(r).some(v => String(v == null ? '' : v).toLowerCase().includes(q))) : rows
    },
    shown() { return this.filtered.slice(0, 500) },
    total() {
      const leaves = this.state.accounts.filter(r => r.leaf)
      return { debit: leaves.reduce((s, r) => s + this.value(r, 'debit'), 0), credit: leaves.reduce((s, r) => s + this.value(r, 'credit'), 0) }
    }
  },
  created() {
    registerWorkGuard(this.mayLeave)
    this.load()
  },
  beforeDestroy() {
    releaseWorkGuard(this.mayLeave)
  },
  methods: {
    day: v => v ? new Date(v + 'T00:00:00').toLocaleDateString('vi-VN') : '',
    time: v => v ? new Date(v).toLocaleString('vi-VN') : '',
    money: v => new Intl.NumberFormat('vi-VN').format(Number(v) || 0),
    rowKey(r) {
      if (this.tab === 'accounts') return r.account
      if (this.tab === 'details') return r.account + '|' + r.code
      if (this.tab === 'stock') return String(r.warehouse || '') + '|' + String(r.code || '') + '|' + String(r.account || '')
      return r.code
    },
    editable(r) { return !this.state.locked && !this.readOnlyTab && (this.tab !== 'accounts' || r.leaf) },
    value(r, key) { const c = this.changes[this.tab + ':' + this.rowKey(r)]; return c && c[key] !== undefined ? c[key] : Number(r[key]) || 0 },
    confirmedValue(r) {
      const c = this.changes[this.tab + ':' + this.rowKey(r)]
      if (c && c.confirmed !== undefined) return Boolean(c.confirmed)
      if (typeof r.confirmed === 'boolean') return r.confirmed
      if (typeof r.openingKnown === 'boolean') return r.openingKnown
      return r.quantity !== null && r.quantity !== undefined && r.quantity !== ''
    },
    stockOpeningLabel(r) {
      const confirmed = this.confirmedValue(r)
      if (!confirmed) return 'Chưa khai'
      const qty = this.value(r, 'quantity')
      return qty === 0 ? 'Đã xác nhận (tồn 0)' : 'Đã xác nhận'
    },
    draft(r, key) {
      if (this.tab === 'stock' && !this.confirmedValue(r) && (r[key] === null || r[key] === undefined || r[key] === '')) {
        const c = this.changes[this.tab + ':' + this.rowKey(r)]
        if (!c || c[key] === undefined) return ''
      }
      return this.money(this.value(r, key))
    },
    toggleConfirmed(r, checked) {
      const id = this.tab + ':' + this.rowKey(r)
      this.$set(this.changes, id, { ...(this.changes[id] || {}), confirmed: checked, row: r, tab: this.tab })
    },
    edit(r, key, text) {
      const n = parseAmount(text)
      if (Number.isNaN(n)) { this.$message.error('Số không hợp lệ. Nhập số không âm, ví dụ 1.500.000'); return }
      const id = this.tab + ':' + this.rowKey(r)
      const next = { ...(this.changes[id] || {}), [key]: n, row: r, tab: this.tab }
      if (this.tab === 'stock' && next.confirmed === undefined) next.confirmed = true
      this.$set(this.changes, id, next)
    },
    mayLeave() {
      return !this.dirty || window.confirm('Số dư đầu kỳ có thay đổi chưa lưu. Bỏ thay đổi để rời trang?')
    },
    async run(work) {
      this.busy = true; this.error = ''
      try { await work() } catch (e) {
        const d = e.response && e.response.data
        const fallbackByCode = {
          opening_locked: 'Số dư đầu kỳ của năm này đã chốt, không thể chỉnh sửa.',
          period_locked: 'Kỳ hoặc năm kế toán đã khóa, không thể sửa số dư ảnh hưởng kỳ đã chốt.',
          version_conflict: 'Số dư đầu kỳ vừa thay đổi ở phiên khác. Tải lại trước khi lưu.'
        }
        this.error = (d && d.issues && d.issues.length && d.issues.map(i => i.message).join(' ')) ||
          (d && (d.message || fallbackByCode[d.code])) || 'Chưa thực hiện được. Thử lại sau.'
      } finally { this.busy = false }
    },
    load() { return this.run(async() => { this.state = await request.get('/portal/opening', local) }) },
    async save() {
      const byTab = {}
      const itemOpenings = new Map()
      for (const c of Object.values(this.changes)) {
        const r = c.row
        const itemId = r.itemId || r.item_id
        if (c.tab === 'stock' && itemId) {
          const groupKey = String(r.warehouse || '') + '|' + String(itemId)
          if (!itemOpenings.has(groupKey)) {
            itemOpenings.set(groupKey, { warehouse: String(r.warehouse || ''), itemId: String(itemId), version: r.version || 0, balances: [] })
          }
          itemOpenings.get(groupKey).balances.push({
            account: r.account || '',
            qty: String(c.quantity !== undefined ? c.quantity : Number(r.quantity) || 0),
            amount: String(c.amount !== undefined ? c.amount : Number(r.amount) || 0),
            confirmed: c.confirmed !== undefined ? Boolean(c.confirmed) : this.confirmedValue(r)
          })
          continue
        }
        const row = {}
        for (const col of COLUMNS[c.tab]) if (!col.number && !col.check) row[col.key] = r[col.key]
        for (const col of COLUMNS[c.tab].filter(x => x.edit)) row[col.key] = c[col.key] !== undefined ? c[col.key] : Number(r[col.key]) || 0
        if (c.tab === 'stock') row.confirmed = c.confirmed !== undefined ? Boolean(c.confirmed) : this.confirmedValue(r)
        ;(byTab[c.tab] = byTab[c.tab] || []).push(row)
      }
      this.costNotice = ''
      await this.run(async() => {
        let markedDirty = false
        // Imports overwrite and can be sent again. Item openings carry a version, so they go last: a refused
        // import (opening_parent_balance) must not leave them saved while the screen still holds the old version.
        for (const [tab, rows] of Object.entries(byTab)) {
          const res = await request.post('/portal/opening/' + tab + '/import', { mode: 'update', dryRun: false, rows }, local)
          if (res && (res.costDirty || res.cost_dirty)) markedDirty = true
        }
        for (const entry of itemOpenings.values()) {
          const res = await saveItemOpening(entry)
          if (res && (res.costDirty || res.cost_dirty)) markedDirty = true
        }
        this.changes = {}
        if (markedDirty) this.costNotice = 'Đã lưu số dư đầu kỳ. Phát sinh giá vốn đã được đánh dấu cần tính lại từ đầu năm.'
        this.$message.success('Đã lưu số dư đầu kỳ.')
      })
      if (!this.dirty) await this.load()
    },
    async lock() {
      try {
        await this.$confirm('Chốt số dư đầu kỳ? Sau khi chốt, muốn sửa phải để quản trị đơn vị mở lại, có ghi nhật ký.', 'Chốt số dư', { confirmButtonText: 'Chốt số dư', cancelButtonText: 'Hủy' })
      } catch { return }
      await this.run(async() => { await request.post('/portal/opening/lock', {}, local) })
      await this.load()
    },
    async unlock() {
      await this.run(async() => { await request.post('/portal/opening/unlock', { reason: this.reason }, local); this.reopen = false })
      await this.load()
    }
  }
}
</script>

<style scoped>
.ob-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
.ob-head .tb-help { margin: 4px 0 0; }
.ob-status { display: grid; text-align: right; gap: 2px; }
.ob-status span { color: var(--tb-muted); font-size: 13.5px; }
.ob-actions { display: inline-flex; gap: 8px; }
.ob-issues { margin: 0; padding: 4px 20px 14px 38px; line-height: 1.6; }
.ob-issues li { color: var(--tb-ink); }
.ob-ok { margin: 0; padding: 4px 20px 14px; color: var(--tb-ok); font-weight: 600; }
.ob-pad { padding: 0 20px 12px; margin: 0; }
.ob-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 20px; }
.ob-find { display: inline-flex; align-items: center; gap: 8px; margin-left: auto; }
.ob-find input { min-height: 36px; padding: 4px 10px; border: 1px solid var(--tb-line); border-radius: var(--tb-radius); }
.ob-table-wrap { overflow-x: auto; }
.ob-table td, .ob-table th { white-space: nowrap; }
.ob-input { width: 150px; min-height: 32px; padding: 2px 8px; border: 1px solid var(--tb-line); border-radius: var(--tb-radius); text-align: right; font: inherit; font-variant-numeric: tabular-nums; }
.ob-input:focus { outline: 2px solid var(--tb-focus, #1B2E6E); outline-offset: 1px; }
.ob-parent td { font-weight: 700; }
.ob-confirm { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
.ob-log { margin: 0; padding: 8px 20px 14px; list-style: none; }
.ob-log li { padding: 6px 0; border-bottom: 1px solid var(--tb-line); }
.ob-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 12px; }
</style>
