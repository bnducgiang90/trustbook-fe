<template>
  <main class="tb-page voucher" :data-editor-path="mountedPath">
    <header class="tb-heading">
      <div class="voucher-heading-text">
        <router-link class="tb-link" to="/portal/documents">Sổ chứng từ</router-link>
        <h1><i class="el-icon-tickets voucher-icon" aria-hidden="true" />{{ routeKind || 'Chứng từ nháp' }}</h1>
        <p>{{ unitName }} · <strong class="tb-mst">MST {{ context.mst }}</strong> · <span v-if="context.year">Năm {{ context.year }}</span><router-link v-else class="tb-link" to="/portal/units">Chọn năm tài chính</router-link></p>
      </div>
      <button class="tb-primary" @click="startNew">Lập chứng từ nháp</button>
    </header>
    <p v-if="error" class="tb-notice" role="alert">
      {{ error }} <button v-if="!draft" @click="load">Tải lại</button>
    </p>
    <section v-if="draft" class="tb-panel entry-panel">
      <form ref="form" novalidate @submit.prevent="save()" @keydown="editorKey">
        <p v-if="data.invoice" class="tb-source">
          Hóa đơn {{ data.invoice.series }} · {{ data.invoice.number }} · {{ data.invoice.gross }}
          ({{ data.invoice.currency }})
        </p>
        <div class="tb-form">
          <label
            >Loại chứng từ<select
              v-model="data.kind"
              :disabled="!!routeKind || hasOtherLines"
              @change="tab = 'entries'"
            >
              <option v-for="v in vouchers" :key="v[1]">{{ v[0] }}</option>
            </select></label
          >
          <label
            >Ngày chứng từ<input ref="date" v-model="draft.date" placeholder="dd/mm/yyyy" @blur="formatDate"
          /></label>
          <label>Nội dung<input v-model="draft.title" maxlength="180" /></label>
          <div class="lookup-field">
            <label
              >{{ cashOut ? 'Người nhận' : 'Đối tác'
              }}<input
                v-model="data.partner"
                maxlength="180"
                @keydown="lookupKey($event, data, 'partner', 'partners')"
            /></label>
            <button
              type="button"
              aria-label="Tra cứu đối tác"
              title="Tra cứu đối tác (F2)"
              @click="
                showLookup(
                  data,
                  'partner',
                  'partners',
                  $event.currentTarget.previousElementSibling.querySelector('input')
                )
              "
            >
              <i class="el-icon-search" aria-hidden="true" />
            </button>
          </div>
          <label
            >Tiền tệ<input
              v-model.trim="data.currency"
              maxlength="3"
              @blur="data.currency = data.currency.toUpperCase()"
          /></label>
        </div>
        <p v-if="context.year && validDate && validDate.slice(0, 4) !== context.year" class="issue">
          Ngày chứng từ thuộc năm khác năm đang làm việc.
        </p>
        <p v-if="draft.date && !validDate" class="issue">Ngày chứng từ chưa hợp lệ. Ví dụ 01/02/2026.</p>
        <details class="transaction-info">
          <summary>Thông tin giao dịch</summary>
          <div class="tb-form">
            <label v-for="f in headerFields" :key="f[0]" :class="{ 'check-field': f[2] === 'flag' }">
              <input v-if="f[2] === 'flag'" v-model="data.header[f[0]]" type="checkbox" />
              {{ f[1] }}
              <input v-if="f[2] !== 'flag'" v-model="data.header[f[0]]" @keydown="lookupKey($event, data.header, f[0], f[2])" />
            </label>
          </div>
        </details>
        <div class="section-tabs" aria-label="Phần chứng từ">
          <button v-for="s in tabs" :key="s" type="button" :aria-pressed="tab === s" @click="switchTab(s)">
            {{ sections[s][0] }}
          </button>
        </div>
        <div class="tb-section">
          <h2>{{ sections[tab][0] }}</h2>
          <div class="grid-actions">
            <label v-if="tab === 'entries'"><input v-model="expanded" type="checkbox" /> Cột chi tiết</label>
            <button type="button" @click="addLine">Thêm dòng</button>
          </div>
        </div>
        <details class="keys">
          <summary>Phím tắt</summary>
          Enter sang ô kế · Shift+Enter quay lại · F2 tra mã · Esc đóng tra cứu · Ctrl+S lưu nháp · Ctrl+Enter
          lưu và nhập phiếu tiếp
        </details>
        <div class="mobile-lines">
          <button type="button" @click="$refs.date.focus()">Trở về đầu phiếu</button>
          <label
            >Dòng đang sửa
            <select v-model.number="mobileIndex">
              <option v-for="(row, i) in lines" :key="row.key" :value="i">Dòng {{ i + 1 }}</option>
            </select></label
          >
        </div>
        <div class="grid-scroll">
          <table class="tb-grid" :aria-label="sections[tab][0]">
            <thead>
              <tr>
                <th>Dòng</th>
                <th v-for="f in fields" :key="f[0]" :class="{ numeric: isNumeric(f) }">{{ f[1] }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in lines" :key="row.key" :class="{ 'mobile-selected': i === mobileIndex }">
                <th scope="row">{{ i + 1 }}</th>
                <td v-for="(f, col) in fields" :key="f[0]" :data-label="f[1]">
                  <div class="cell">
                    <input
                      v-if="f[2] === 'flag'"
                      v-model="row[f[0]]"
                      type="checkbox"
                      :aria-label="f[1]"
                      :data-cell="col"
                      :data-row="i"
                    />
                    <input
                      v-else
                      v-model="row[f[0]]"
                      :aria-label="f[1]"
                      :data-cell="col"
                      :data-row="i"
                      :class="{ numeric: isNumeric(f), invalid: cellError(row, f) }"
                      :aria-invalid="!!cellError(row, f)"
                      :inputmode="isNumeric(f) ? 'decimal' : 'text'"
                      :placeholder="f[2] === 'date' ? 'dd/mm/yyyy' : null"
                      @blur="formatCell(row, f)"
                      @keydown="lookupKey($event, row, f[0], f[2])"
                    />
                    <button
                      v-if="isLookup(f[2])"
                      type="button"
                      tabindex="-1"
                      :aria-label="'Tra cứu ' + f[1]"
                      :title="'Tra cứu ' + f[1] + ' (F2)'"
                      @click="showLookup(row, f[0], f[2], $event.currentTarget.previousElementSibling)"
                    >
                      <i class="el-icon-search" aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    v-if="cellError(row, f)"
                    type="button"
                    tabindex="-1"
                    class="issue inline-issue"
                    @click="focusCell(i, col)"
                  >
                    Dòng {{ i + 1 }} · {{ cellError(row, f) }}
                  </button>
                </td>
                <td><button type="button" @click="drop(i)">Bỏ dòng</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <button v-if="removed && removed.tab === tab" type="button" @click="undo">Hoàn tác bỏ dòng</button>
        <footer class="save-bar">
          <div>
            Tổng hạch toán<span v-if="data.currency"> ({{ data.currency.toUpperCase() }})</span> <strong>{{ totals.total }}</strong> · {{ entryCount }} dòng
            <small v-if="totals.invalid"> · {{ totals.invalid }} dòng chưa tính</small
            ><span role="status">{{ status }}</span>
          </div>
          <button type="button" class="tb-secondary" :disabled="busy" @click="submitReview">Gửi duyệt</button>
          <button type="submit" class="tb-primary" :disabled="busy">Lưu nháp</button>
          <button type="button" class="tb-secondary" :disabled="busy" @click="saveNext">Lưu nháp và nhập phiếu tiếp</button>
        </footer>
        <div v-if="conflict" class="tb-notice">
          <button type="button" @click="inspectConflict = !inspectConflict">Xem bản đã lưu</button>
          <button type="button" @click="copyConflict">Lưu thành bản nháp khác</button>
          <div v-if="inspectConflict">
            <p>{{ conflict.title }} · {{ conflict.date }} · {{ rowTotal(conflict) }}</p>
            <ul>
              <li v-for="(line, n) in conflict.details.entries" :key="n">
                Dòng {{ n + 1 }} · {{ line.debit || '-' }} / {{ line.credit || '-' }} ·
                {{ line.inputAmount || line.amount || '-' }} ({{ conflict.details.currency || (conflict.details.invoice && conflict.details.invoice.currency) || 'VND' }}) · {{ line.memo }}
              </li>
            </ul>
            <button type="button" @click="replaceConflict">Mở bản đã lưu</button>
          </div>
        </div>
      </form>
    </section>
    <section class="tb-panel">
      <div class="tb-section"><h2>Bản nháp của tôi</h2></div>
      <p v-if="$route.query.from && $route.query.to" class="tb-source">Ngày chứng từ từ {{ $route.query.from }} đến {{ $route.query.to }} · <router-link to="/portal/drafts" class="tb-link">Xem cả năm</router-link></p>
      <p v-if="!visibleRows.length" class="tb-notice">
        {{ loading ? 'Đang tải bản nháp…' : 'Chưa có chứng từ nháp trong kỳ.' }}
      </p>
      <div v-for="r in visibleRows" :key="r.id" class="tb-listrow">
        <span>{{ r.details.inputDate || r.date }}</span>
        <button class="tb-link" @click="openSaved(r)">{{ r.title }}</button><span>{{ r.details.kind }}</span>
        <span>{{ rowTotal(r) }}</span
        ><small>{{ r.details.savedAt ? localTime(r.details.savedAt) : '' }}</small>
      </div>
    </section>
    <el-dialog
      :visible="!!leaveDecision"
      title="Rời phiếu đang nhập"
      width="min(480px, 95vw)"
      :close-on-click-modal="false"
      @close="finishLeave('stay')"
    >
      <p>Phiếu có thay đổi chưa lưu. Bạn muốn làm gì?</p>
      <div slot="footer" class="tb-actions draft-dialog-actions">
        <button type="button" class="tb-secondary" @click="finishLeave('stay')">Ở lại</button>
        <button type="button" class="tb-secondary" @click="finishLeave('discard')">Bỏ thay đổi</button>
        <button class="tb-primary" @click="finishLeave('save')">Lưu nháp và tiếp tục</button>
      </div>
    </el-dialog>
    <el-dialog
      :visible="expired"
      title="Đăng nhập lại để lưu bản nháp"
      width="min(440px, 95vw)"
      @close="
        expired = false
        password = ''
      "
    >
      <form class="tb-form" @submit.prevent="resumeSession">
        <label>Tên đăng nhập<input v-model="username" autocomplete="username" required /></label>
        <label
          >Mật khẩu<input v-model="password" type="password" autocomplete="current-password" required
        /></label>
        <p v-if="authError" role="alert">{{ authError }}</p>
        <button class="tb-primary" :disabled="authBusy">Đăng nhập lại</button>
      </form>
    </el-dialog>
    <voucher-lookup
      v-if="lookup"
      :label="lookupLabels[lookup.source]"
      :items="catalogs[lookup.source] || []"
      :busy="lookupBusy"
      :error="lookupError"
      @retry="fetchCatalog(lookup.source)"
      @cancel="closeLookup()"
      @choose="closeLookup"
    />
  </main>
</template>
<script>
import { vouchers } from './catalog'
import { readWork, saveWork } from './work'
import request from '@/utils/request'
import VoucherLookup from './VoucherLookup'
import {
  blankLine,
  sections,
  ledgerDetails,
  headerFields,
  voucherSections,
  populated,
  summarize,
  isoDate,
  localDate,
  parseAmount,
  lineAmount,
  moneyText,
  fold
} from './voucher-fields'
import { newDraft, editDraft, storedDraft, signature, sameWrite } from './voucher-draft'
import { voucherContext, registerWorkGuard, releaseWorkGuard } from './voucher-session'

export default {
  name: 'VoucherDrafts',
  components: { VoucherLookup },
  data() {
    return {
      mountedPath: this.$route.path,
      vouchers,
      sections,
      headerFields,
      context: voucherContext(),
      unitName: '',
      rows: [],
      draft: null,
      baseline: '',
      loading: false,
      busy: false,
      error: '',
      conflict: null,
      inspectConflict: false,
      tab: 'entries',
      expanded: false,
      mobileIndex: 0,
      removed: null,
      catalogs: {},
      lookup: null,
      lookupBusy: false,
      lookupError: '',
      lookupLabels: { accounts: 'tài khoản', partners: 'đối tác', items: 'vật tư', warehouses: 'kho' },
      leaveDecision: null,
      expired: false,
      username: '',
      password: '',
      authError: '',
      authBusy: false,
      lastAttempt: null
    }
  },
  computed: {
    visibleRows() {
      const { from, to } = this.$route.query
      return this.rows.filter(row => (!from || row.date >= from) && (!to || row.date <= to))
    },
    data() {
      return this.draft && this.draft.details
    },
    routeKind() {
      const v = vouchers.find((v) => v[1] === this.$route.path)
      return v && v[0]
    },
    cashOut() {
      return this.data.kind === vouchers[1][0]
    },
    tabs() {
      return voucherSections(this.data.kind)
    },
    fields() {
      const fields = this.tab === 'entries' && this.expanded
        ? sections.entries[1].concat(ledgerDetails)
        : sections[this.tab][1]
      const currency = this.data.currency.trim().toUpperCase()
      return fields.map(field => {
        const [key, label, type] = field
        if (type !== 'money' && key !== 'donGiaBan' && key !== 'chietKhau') return field
        return [key, currency ? label + ' (' + currency + ')' : label, type]
      })
    },
    lines() {
      return this.data[this.tab]
    },
    entryCount() {
      return this.data.entries.filter(populated).length
    },
    hasOtherLines() {
      return Object.keys(sections).some((s) => s !== 'entries' && this.data[s].some(populated))
    },
    totals() {
      return summarize(this.data.entries, this.scale)
    },
    scale() {
      return this.data.currency === 'VND' ? 0 : 2
    },
    validDate() {
      return isoDate(this.draft.date)
    },
    dirty() {
      return !!this.draft && signature(this.draft) !== this.baseline
    },
    status() {
      if (this.busy) return 'Đang lưu…'
      if (this.dirty) return 'Có thay đổi'
      return this.data.savedAt
        ? 'Đã lưu lúc ' + this.localTime(this.data.savedAt)
        : this.draft.version
        ? 'Đã lưu'
        : 'Nháp mới'
    },
    accountCodes() {
      return new Set((this.catalogs.accounts || []).map((row) => row.code))
    }
  },
  async created() {
    registerWorkGuard(this.mayLeave)
    await this.load()
    if (this._isDestroyed) return
    this.applyRoute()
    this.fetchCatalog('accounts')
  },
  mounted() {
    window.addEventListener('beforeunload', this.beforeUnload)
    window.addEventListener('keydown', this.shortcut)
  },
  beforeDestroy() {
    releaseWorkGuard(this.mayLeave)
    window.removeEventListener('beforeunload', this.beforeUnload)
    window.removeEventListener('keydown', this.shortcut)
  },
  beforeRouteLeave(to, from, next) {
    this.mayLeave().then((ok) => next(ok || false))
  },
  beforeRouteUpdate(to, from, next) {
    this.mayLeave().then((ok) => {
      if (!ok) return next(false)
      next()
      this.$nextTick(this.applyRoute)
    })
  },
  methods: {
    localTime(value) {
      return new Date(value).toLocaleString('vi-VN')
    },
    async load() {
      this.loading = true
      this.error = ''
      try {
        const [rows, units] = await Promise.all([
          readWork('vouchers'),
          request.get('/portal/access/units', { localErrors: true, preserveEditor: true })
        ])
        this.rows = rows.filter((row) => !row.details.year || String(row.details.year) === this.context.year)
        this.unitName = (units.find((r) => r.mst === this.context.mst) || {}).name || ''
      } catch {
        this.error = 'Chưa tải được danh sách nháp hoặc đơn vị.'
      } finally {
        this.loading = false
      }
    },
    applyRoute() {
      this.draft = null
      const q = this.$route.query
      if (q.id) {
        const row = this.rows.find((r) => r.id === q.id)
        if (row) this.install(editDraft(row))
        else this.error = 'Không tìm thấy bản nháp trong đơn vị và năm đã chọn.'
      } else if (this.routeKind || q.new || q.kind)
        this.fresh(this.routeKind || (vouchers.find((v) => v[1].endsWith('/' + q.kind)) || vouchers[1])[0])
    },
    fresh(kind, date) {
      this.install(newDraft(kind, this.context.year, date))
      this.$nextTick(() => this.$refs.date && this.$refs.date.focus())
    },
    install(draft) {
      this.draft = draft
      this.baseline = signature(draft)
      this.tab = 'entries'
      this.mobileIndex = 0
      this.removed = null
      this.error = ''
      this.conflict = null
      this.inspectConflict = false
      this.lastAttempt = null
      this.expanded = false
    },
    async startNew() {
      if (await this.mayLeave()) this.fresh(this.routeKind || vouchers[1][0])
    },
    async openSaved(row) {
      if (this.routeKind) {
        this.$router.push({ path: '/portal/drafts', query: { id: row.id } })
        return
      }
      if (await this.mayLeave()) this.install(editDraft(row))
    },
    rowTotal(row) {
      const d = row.details,
        currency = d.currency || (d.invoice && d.invoice.currency) || 'VND'
      const entries = (d.entries || []).map((r) => ({
        ...r,
        amount: r.inputAmount === undefined ? moneyText(r.amount) : r.inputAmount
      }))
      if (!d.schemaVersion && currency === 'VND')
        entries.forEach((line, i) => {
          line.originalAmount = d.entries[i].amount
        })
      return summarize(entries, currency === 'VND' ? 0 : 2).total + ' (' + currency + ')'
    },
    beforeUnload(e) {
      if (this.dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    },
    async mayLeave() {
      if (this.busy) return false
      if (!this.dirty) return true
      if (this.leaveDecision) return false
      return new Promise((resolve) => {
        this.leaveDecision = resolve
      })
    },
    async finishLeave(choice) {
      const resolve = this.leaveDecision
      if (!resolve) return
      this.leaveDecision = null
      if (choice === 'discard') this.baseline = signature(this.draft)
      resolve(choice === 'save' ? await this.save() : choice === 'discard')
    },
    async resumeSession() {
      if (this.authBusy) return
      this.authBusy = true
      this.authError = ''
      const session = this.$store.state.user.user.user
      try {
        await this.$store.dispatch('user/login', {
          username: this.username,
          password: this.password,
          mst: session.user.taxCode,
          financialYear: session.financialYear,
          expectedOwner: this.context.owner
        })
        this.expired = false
        this.password = ''
        await this.save()
      } catch {
        this.authError = 'Kiểm tra tài khoản đã mở bản nháp và mật khẩu.'
      } finally {
        this.authBusy = false
      }
    },
    async submitReview() {
      if (!this.validDate || !this.entryCount || this.totals.invalid) {
        this.error = 'Kiểm tra ngày chứng từ và số tiền các dòng hạch toán.'
        return
      }
      const kind = vouchers.find(v => v[0] === this.data.kind)
      if (!kind || !(await this.save())) return
      const snapshot = storedDraft(this.draft, this.context.year)
      this.busy = true
      try {
        const payload = snapshot.details
        for (const [tab, [, fields]] of Object.entries(sections)) {
          payload[tab] = payload[tab].filter(populated).map(line => {
            const { key, inputAmount, originalAmount, ...body } = line
            if (tab !== 'entries') {
              for (const [field, label, type] of fields) {
                if (!['money','quantity'].includes(type) || !body[field]) continue
                const number = parseAmount(body[field], type === 'quantity' ? 8 : this.scale)
                if (number === null) throw new Error('Kiểm tra ' + label)
                body[field] = number
              }
            }
            return body
          })
        }
        delete payload.savedAt
        await request.post('/portal/voucher-reviews', {
          id: snapshot.id, kind: kind[1].split('/').pop(), day: snapshot.date, title: snapshot.title, payload
        }, { localErrors: true })
        this.busy = false
        await this.$router.push({ path: '/portal/voucher-reviews', query: { id: snapshot.id } })
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || e.message || 'Chưa gửi được chứng từ.'
      } finally { this.busy = false }
    },
    async saveNext() {
      const kind = this.data.kind,
        date = this.validDate ? this.draft.date : undefined
      if (await this.save()) this.fresh(kind, date)
    },
    async save() {
      if (this.busy || !this.draft) return false
      if (signature(this.context) !== signature(voucherContext())) {
        this.error = 'Để lưu bản nháp, hãy dùng lại tài khoản, đơn vị và năm tài chính lúc lập phiếu.'
        return false
      }
      if (this.conflict) {
        this.error = 'Bản nháp đã được sửa ở nơi khác. Xem bản đã lưu hoặc lưu thay đổi thành bản nháp mới.'
        return false
      }
      const editing = this.draft,
        snapshot = JSON.parse(JSON.stringify(editing))
      const payload = storedDraft(snapshot, this.context.year)
      const previous = this.lastAttempt
      payload.details.savedAt = new Date().toISOString()
      this.busy = true
      this.error = ''
      try {
        let saved
        try {
          saved = await saveWork('vouchers', payload)
        } catch (e) {
          if (!e.response || e.response.status !== 409) {
            this.lastAttempt = payload
            throw e
          }
          const latest = (await readWork('vouchers')).find((r) => r.id === payload.id)
          if (!latest || !previous || !sameWrite(latest, previous)) {
            this.conflict = latest
            throw e
          }
          payload.version = latest.version
          saved = await saveWork('vouchers', payload)
        }
        this.lastAttempt = null
        snapshot.version = saved.version
        snapshot.details.savedAt = saved.details.savedAt
        editing.version = saved.version
        this.$set(editing.details, 'savedAt', saved.details.savedAt)
        this.baseline = signature(snapshot)
        this.rows = [saved, ...this.rows.filter((r) => r.id !== saved.id)]
        this.$message.success('Đã lưu chứng từ nháp')
        return !this.dirty
      } catch (e) {
        if (e.response && e.response.status === 401) this.expired = true
        this.error = this.conflict
          ? 'Bản nháp đã được sửa ở tab khác.'
          : e.response && e.response.status === 401
          ? 'Phiên đã hết hạn. Đăng nhập lại cùng tài khoản rồi thử lưu.'
          : 'Chưa lưu được bản nháp. Nội dung đang nhập vẫn ở đây, bạn có thể thử lại.'
        return false
      } finally {
        this.busy = false
      }
    },
    copyConflict() {
      this.draft.id = crypto.randomUUID()
      this.draft.version = 0
      this.conflict = null
      this.lastAttempt = null
      this.save()
    },
    replaceConflict() {
      this.$confirm('Mở bản đã lưu và bỏ các thay đổi đang nhập?', 'Mở bản nháp')
        .then(() => this.install(editDraft(this.conflict)))
        .catch(() => {})
    },
    shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && this.draft) {
        e.preventDefault()
        if (!this.lookup && !this.leaveDecision && !this.expired) this.save()
      }
    },
    switchTab(tab) {
      this.tab = tab
      this.mobileIndex = 0
    },
    isNumeric(f) {
      return ['money', 'quantity'].includes(f[2])
    },
    cellError(row, f) {
      if (!row[f[0]]) {
        return this.tab === 'entries' && ['debit', 'credit', 'amount'].includes(f[0]) && populated(row)
          ? 'Cần bổ sung ' + f[1]
          : ''
      }
      if (f[2] === 'accounts' && this.catalogs.accounts && !this.accountCodes.has(row[f[0]]))
        return 'Tài khoản chưa có trong danh mục'
      if (f[0] === 'amount' && lineAmount(row, this.scale) !== null) return ''
      if (this.isNumeric(f) && parseAmount(row[f[0]], f[2] === 'money' ? this.scale : 6) === null)
        return 'Kiểm tra số tiền hoặc số lẻ'
      if (f[2] === 'date' && !isoDate(row[f[0]])) return 'Ngày chưa hợp lệ'
      return ''
    },
    formatCell(row, f) {
      const val = row[f[0]]
      if (!val) return
      if (this.isNumeric(f)) {
        const parsed = parseAmount(val, f[2] === 'money' ? this.scale : 6)
        if (parsed !== null) this.$set(row, f[0], moneyText(parsed))
      }
      if (f[2] === 'date' && isoDate(val)) this.$set(row, f[0], localDate(isoDate(val)))
    },
    formatDate() {
      if (this.validDate) this.draft.date = localDate(this.validDate)
    },
    focusCell(i, c) {
      this.mobileIndex = i
      this.$nextTick(() => {
        const el = this.$el.querySelector('[data-row="' + i + '"][data-cell="' + c + '"]')
        if (el) el.focus()
      })
    },
    addLine() {
      this.lines.push(blankLine())
      this.focusCell(this.lines.length - 1, 0)
    },
    drop(i) {
      this.removed = { row: this.lines.splice(i, 1)[0], i, tab: this.tab }
      if (!this.lines.length) this.lines.push(blankLine())
      this.focusCell(Math.min(i, this.lines.length - 1), 0)
    },
    undo() {
      const { i, row } = this.removed
      if (this.lines.length === 1 && !populated(this.lines[0])) this.lines.splice(0, 1)
      this.lines.splice(i, 0, row)
      this.removed = null
      this.focusCell(i, 0)
    },
    editorKey(e) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.key !== 'Enter' ||
        this.lookup ||
        this.leaveDecision ||
        this.expired
      )
        return
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        this.saveNext()
        return
      }
      if (!e.target.matches('input:not([type=checkbox])')) return
      e.preventDefault()
      if (e.target.hasAttribute('data-cell')) {
        this.moveCell(e.target, e.shiftKey ? -1 : 1)
        return
      }
      const inputs = Array.from(this.$refs.form.querySelectorAll('input:not([type=checkbox]),select')).filter(
        (x) => !x.disabled && !x.closest('details:not([open])') && x.getClientRects().length
      )
      const next = inputs[inputs.indexOf(e.target) + (e.shiftKey ? -1 : 1)]
      if (next) next.focus()
    },
    moveCell(el, step) {
      const i = Number(el.dataset.row),
        c = Number(el.dataset.cell) + step
      if (c >= 0 && c < this.fields.length) this.focusCell(i, c)
      else if (i + step >= 0 && i + step < this.lines.length)
        this.focusCell(i + step, step > 0 ? 0 : this.fields.length - 1)
      else if (step > 0 && populated(this.lines[i])) this.addLine()
      else if (step < 0 && i === 0) {
        const fields=Array.from(this.$refs.form.querySelectorAll('input:not([type=checkbox]):not([data-cell])'))
          .filter(input=>!input.closest('details:not([open])') && input.getClientRects().length)
        if(fields.length) fields[fields.length-1].focus()
      }
    },
    isLookup(source) {
      return Object.prototype.hasOwnProperty.call(this.lookupLabels, source)
    },
    lookupKey(e, row, key, source) {
      if (!this.isLookup(source) || e.isComposing || e.keyCode === 229) return
      if (e.key === 'F2' || (source === 'accounts' && e.key === ' ')) {
        e.preventDefault()
        this.showLookup(row, key, source, e.currentTarget)
      }
    },
    showLookup(row, key, source, el) {
      this.lookup = { row, key, source, el }
      this.fetchCatalog(source)
    },
    async fetchCatalog(source) {
      if (this.catalogs[source]) {
        this.lookupBusy = false
        this.lookupError = ''
        return
      }
      this.lookupBusy = true
      this.lookupError = ''
      try {
        let items = []
        if (source === 'accounts') {
          const r = await request.get('/dm/accounts', { localErrors: true, preserveEditor: true })
          items = r.items.map((a) => ({ code: a.sohieutk, name: a.ten_tk }))
        } else {
          let page = 1,
            total
          do {
            const r = await request.get('/portal/' + source, {
              params: { page, size: 500 },
              localErrors: true,
              preserveEditor: true
            })
            items.push(...r.rows)
            total = r.total
            if (!r.rows.length) break
            page++
          } while (items.length < total)
        }
        this.$set(
          this.catalogs,
          source,
          Object.freeze(
            items.map((a) => ({
              ...a,
              hint: a.unit || a.kind || a.warehouse || '',
              matchCode: fold(a.code),
              match: fold([a.code, a.name, a.unit, a.kind].join(' '))
            }))
          )
        )
      } catch {
        if (this.lookup && this.lookup.source === source) this.lookupError = 'Chưa tải được danh mục.'
      } finally {
        if (!this.lookup || this.lookup.source === source) this.lookupBusy = false
      }
    },
    closeLookup(item) {
      if (!this.lookup) return
      const { row, key, source, el } = this.lookup
      if (item) {
        this.$set(row, key, source === 'partners' ? item.name || item.code : item.code)
        if (source === 'items') {
          this.$set(row, 'tenVatTu', item.name)
          this.$set(row, 'dvt', item.unit || '')
        }
      }
      this.lookup = null
      this.$nextTick(() => {
        el.focus()
        if (item && el.hasAttribute('data-cell')) this.moveCell(el, 1)
      })
    }
  }
}
</script>
<style scoped>
.voucher-heading-text {
  display: grid;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.voucher-heading-text > .tb-link {
  justify-self: start;
  padding: 0;
  font-size: 14px;
  line-height: 1.5;
}
.voucher-heading-text h1 {
  display: flex;
  align-items: center;
  gap: 12px;
  letter-spacing: normal;
  line-height: 1.25;
}
.voucher-heading-text p {
  margin: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.voucher-icon {
  background: var(--tb-action);
  color: white;
  border-radius: 9px;
  padding: 8px;
  font-size: 22px;
}
.voucher .entry-panel {
  overflow: visible;
}
.voucher .entry-panel details,
.section-tabs,
.mobile-lines {
  margin: 0 20px;
}
.voucher details {
  padding: 9px 0;
}
.voucher .keys {
  font-size: 13px;
  color: var(--tb-muted);
}
.section-tabs {
  border-bottom: 1px solid var(--tb-line);
}
.voucher .section-tabs button {
  border: 0;
  border-radius: 6px 6px 0 0;
}
.voucher .section-tabs [aria-pressed='true'] {
  background: var(--tb-action);
  color: #fff;
}
.grid-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.voucher .entry-panel .tb-section {
  padding-bottom: 4px;
}
.voucher .save-bar {
  padding: 12px 20px;
  border-radius: 0 0 12px 12px;
}
.voucher .legacy {
  margin: 4px 16px 12px;
}
.voucher .entry-panel .tb-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr));
  align-items: end;
}
.voucher .tb-form input,
.voucher .tb-form select,
.lookup-field label {
  min-width: 0;
  width: 100%;
}
.voucher .entry-panel .tb-form > * {
  min-width: 0;
}
.voucher .transaction-info {
  border: 1px solid var(--tb-line);
  border-radius: 8px;
  background: var(--tb-tint);
  padding: 0;
}
.voucher .transaction-info summary {
  padding: 11px 14px;
  width: 100%;
  color: var(--tb-link);
  font-weight: 600;
}
.voucher .transaction-info .tb-form { padding: 4px 14px 16px; }
.voucher .check-field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
}
.voucher .entry-panel form > .issue { margin: 0 20px 12px; }
.voucher input[type='checkbox'] {
  width: auto;
}
.lookup-field button {
  flex: none;
}
.tb-dark .voucher .save-bar {
  background: var(--tb-tint);
}
.tb-dark .voucher .issue {
  color: #ffb7ab;
}
.tb-dark .voucher .keys {
  color: var(--tb-muted);
}
.voucher summary {
  cursor: pointer;
  width: fit-content;
  color: inherit;
}
.section-tabs,
.save-bar,
.cell,
.lookup-field {
  display: flex;
  align-items: center;
  gap: 6px;
}
.section-tabs {
  flex-wrap: wrap;
  margin-top: 16px;
}
.section-tabs [aria-pressed='true'] {
  background: var(--tb-action);
  color: white;
}
.lookup-field label {
  flex: 1;
}
.lookup-field {
  align-items: end;
}
.grid-scroll {
  overflow: auto;
}
.grid-scroll table {
  min-width: 100%;
}
.cell input {
  min-width: 0;
  flex: 1 1 8em;
  width: 8em;
}
.cell button { flex: none; }
@media (min-width: 681px) {
  .grid-scroll td:has([data-cell]) { min-width: 9.75em; }
  .grid-scroll td:has(.numeric) { min-width: 8em; }
}
.grid-scroll {
  padding: 0 12px;
}
.grid-scroll td {
  vertical-align: top;
}
.voucher .grid-scroll th:first-child {
  width: 48px;
  white-space: nowrap;
}
.voucher .grid-scroll td:last-child > button {
  white-space: nowrap;
}
.cell button {
  padding: 4px 6px;
}
.cell .numeric {
  text-align: right;
}
.voucher :focus-visible {
  outline: 2px solid var(--tb-focus);
  outline-offset: 1px;
}
.inline-issue {
  background: transparent;
  border: 0;
  text-align: left;
  font-size: 0.78em;
}
.invalid {
  border-color: #ac392f;
}
.issue {
  color: #a12b29;
}
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 1;
  background: var(--tb-panel, #fff);
  border-top: 1px solid var(--tb-line);
  padding: 12px 0;
  flex-wrap: wrap;
}
.save-bar div {
  margin-right: auto;
}
.save-bar [role='status'] {
  display: block;
  font-size: 0.88em;
}
.legacy {
  display: inline-block;
  margin-top: 12px;
}
.mobile-lines {
  display: none;
}
@media (max-width: 680px) {
  .mobile-lines {
    display: block;
  }
  .grid-scroll table,
  .grid-scroll tbody,
  .grid-scroll tr.mobile-selected {
    display: block;
  }
  .grid-scroll thead,
  .grid-scroll tr {
    display: none;
  }
  .grid-scroll td,
  .grid-scroll th {
    display: block;
  }
  .grid-scroll td:before {
    content: attr(data-label);
    display: block;
  }
  .grid-scroll td,
  .grid-scroll th {
    text-align: left;
  }
  .save-bar {
    position: static;
  }
}
</style>
