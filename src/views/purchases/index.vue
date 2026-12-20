<template>
  <main v-loading="busy" class="purchase">
    <header class="purchase-head">
      <div>
        <div class="product"><i class="el-icon-notebook-2" /> {{ productName }}</div>
        <h1>Mua hàng nhập kho</h1>
      </div>
      <div v-if="scopes.length" class="context">
        <label>Đơn vị kế toán<select :value="mst" @change="switchUnit($event)">
          <option v-for="u in units" :key="u.mst" :value="u.mst">
            {{ u.name }} · {{ u.mst }}
          </option>
        </select></label>
        <label>Kỳ kế toán<select :value="period" @change="switchPeriod($event)">
          <option
            v-for="p in periods"
            :key="p.month"
            :value="p.month.slice(0, 7)"
          >
            {{ monthLabel(p.month) }}{{ p.is_open ? '' : ' · Đã khóa' }}
          </option>
        </select></label>
      </div>
    </header>
    <div v-if="error" role="alert" class="error">
      {{ error }} <button class="back" @click="retry">Tải lại</button>
    </div>
    <p v-if="loaded && !scopes.length" class="empty">
      Tài khoản chưa được phân công đơn vị và kỳ kế toán.
    </p>
    <template v-if="scope && ready">
      <receipt-form
        v-if="editing"
        :key="editorKey"
        ref="form"
        :doc="selected"
        :items="data.items"
        :partners="data.partners"
        :period="period"
        :reviewer="scope.reviewer"
        :open="scope.is_open"
        @command="command"
        @close="close"
      />
      <template v-else>
        <div class="metrics">
          <button
            v-for="card in cards"
            :key="card.key"
            @click="
              tab = 'docs'
              status = card.key
            "
          >
            <span>{{ card.label }}</span>
            <strong>{{
              data.docs.filter((d) => d.status === card.key).length
            }}</strong>
          </button>
        </div>
        <section class="register">
          <nav aria-label="Sổ mua hàng">
            <button
              v-for="t in tabs"
              :key="t.key"
              :class="{ chosen: tab === t.key }"
              @click="tab = t.key"
            >
              {{ t.label }}
            </button>
          </nav>
          <header class="register-head">
            <div>
              <h2>{{ activeTab.label }}</h2>
              <small
                v-if="tab !== 'docs'"
              >Phát sinh từ phiếu nhập đã ghi sổ trong kỳ</small>
            </div>
            <div class="actions">
              <button class="secondary" @click="refresh">Làm mới</button>
              <button v-if="tab === 'docs' && scope.is_open" class="primary" @click="create">＋ Lập phiếu nhập</button>
            </div>
          </header>
          <div v-if="tab === 'docs'" class="filters">
            <input
              v-model.trim="search"
              type="search"
              placeholder="Tìm số phiếu, hóa đơn, nhà cung cấp"
              aria-label="Tìm chứng từ"
            >
            <select v-model="status" aria-label="Trạng thái">
              <option value="">Mọi trạng thái</option>
              <option v-for="c in cards" :key="c.key" :value="c.key">
                {{ c.label }}
              </option>
            </select>
          </div>
          <div class="scroll">
            <table v-if="tab === 'docs'">
              <thead>
                <tr>
                  <th>Số chứng từ</th>
                  <th>STT ghi sổ</th>
                  <th>Ngày hạch toán</th>
                  <th>Nhà cung cấp</th>
                  <th>Hóa đơn</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in visible" :key="d.id">
                  <td>
                    <button class="source" @click="openDoc(d.id)">
                      {{ d.voucher_number || 'Chưa cấp' }}
                    </button>
                  </td>
                  <td>{{ d.stt_gs != null ? d.stt_gs : 'Chưa cấp' }}</td>
                  <td>{{ day(d.body.date) }}</td>
                  <td>{{ partner(d.body.supplier) }}</td>
                  <td>{{ d.body.series }} / {{ d.body.invoice }}</td>
                  <td>
                    <span :class="['status', d.status]">{{
                      labels[d.status]
                    }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <table v-if="tab === 'entries'">
              <thead>
                <tr>
                  <th>Chứng từ nguồn</th>
                  <th>TK Nợ</th>
                  <th>TK Có</th>
                  <th>Nhà cung cấp</th>
                  <th class="right">Số tiền (VND)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="e in data.entries" :key="e.id + '-' + e.line">
                  <td>
                    <button class="source" @click="openDoc(e.id)">
                      {{ e.voucher_number || e.code }}
                    </button>
                  </td>
                  <td>{{ e.debit }}</td>
                  <td>{{ e.credit }}</td>
                  <td>{{ partner(e.supplier) }}</td>
                  <td class="right">{{ money(e.amount) }}</td>
                </tr>
              </tbody>
            </table>
            <table v-if="tab === 'stock'">
              <thead>
                <tr>
                  <th>Chứng từ nguồn</th>
                  <th>Vật tư</th>
                  <th>Kho</th>
                  <th class="right">SL nhập</th>
                  <th class="right">Giá trị (VND)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(s, i) in data.stock" :key="i">
                  <td>
                    <button class="source" @click="openDoc(s.id)">
                      {{ s.voucher_number || s.code }}
                    </button>
                  </td>
                  <td>{{ s.sku }} · {{ s.name }}</td>
                  <td>{{ s.warehouse }}</td>
                  <td class="right">{{ money(s.qty) }} {{ s.unit }}</td>
                  <td class="right">{{ money(s.amount) }}</td>
                </tr>
              </tbody>
            </table>
            <table v-if="tab === 'payables'">
              <thead>
                <tr>
                  <th>Nhà cung cấp</th>
                  <th>Chứng từ nguồn</th>
                  <th class="right">Phát sinh Có 331 (VND)</th>
                  <th>Còn phải trả (VND)</th><th>Thanh toán</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in payables" :key="p.id">
                  <td>{{ partner(p.supplier) }}</td>
                  <td>
                    <button class="source" @click="openDoc(p.id)">
                      {{ p.voucher_number || p.code }}
                    </button>
                  </td>
                  <td class="right">{{ money(p.amount) }}</td>
                  <td class="right">{{ money(p.remaining) }}</td>
                  <td><row-action v-if="scope && scope.reviewer && p.remaining>0" icon="el-icon-money" label="Lập thanh toán" @click="beginPayment(p)" />
                    <span v-for="item in p.payments" :key="item.id">{{ item.voucher_number || item.header_id }}<template v-if="item.stt_gs != null"> · STT ghi sổ: {{ item.stt_gs }}</template> · {{ money(item.amount) }} </span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="!rowCount" class="empty">
            {{
              tab === 'docs'
                ? 'Không có chứng từ phù hợp.'
                : 'Chưa có phát sinh ghi sổ trong kỳ.'
            }}
          </p>
        </section>
      </template>
    </template>
    <el-dialog v-if="payment" :visible="true" title="Thanh toán công nợ qua ngân hàng" @close="payment=null">
      <form @submit.prevent="submitPayment">
        <p>{{ paymentNumber }} · Còn phải trả {{ money(payment.remaining) }} VND</p>
        <label>Ngày thanh toán<input v-model="payment.date" type="date" required></label>
        <label>Tài khoản ngân hàng<input v-model.trim="payment.bank" required maxlength="10"></label>
        <label>Số tiền<input v-model.number="payment.amount" type="number" required min="1" step="1" :max="payment.remaining"></label>
        <p v-if="error" role="alert">{{ error }}</p><button :disabled="busy">Ghi thanh toán</button>
      </form>
    </el-dialog>
  </main>
</template>
<script>
import settings from '@/settings'
import request from '@/utils/request'
import { registerWorkGuard, releaseWorkGuard } from '@/views/portal/voucher-session'
import ReceiptForm from './ReceiptForm'
import RowAction from '@/components/RowAction'
const empty = () => ({
  docs: [],
  partners: [],
  items: [],
  entries: [],
  stock: []
})
const labels = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  POSTED: 'Đã ghi sổ'
}
export default {
  name: 'PurchaseWorkspace',
  components: { RowAction, ReceiptForm },
  data() {
    return {
      productName: settings.title,
      payment: null,
      scopes: [],
      mst: '',
      period: '',
      data: empty(),
      busy: false,
      ready: false,
      loaded: false,
      error: '',
      tab: 'docs',
      search: '',
      status: '',
      editing: false,
      id: '',
      labels,
      cards: Object.keys(labels).map((key) => ({ key, label: labels[key] })),
      tabs: [
        { key: 'docs', label: 'Chứng từ' },
        { key: 'entries', label: 'Sổ cái' },
        { key: 'stock', label: 'Thẻ kho' },
        { key: 'payables', label: 'Công nợ' }
      ]
    }
  },
  computed: {
    units() {
      return this.scopes.filter(
        (s, i, a) => a.findIndex((x) => x.mst === s.mst) === i
      )
    },
    periods() {
      return this.scopes.filter((p) => p.mst === this.mst)
    },
    scope() {
      return this.periods.find((p) => p.month.slice(0, 7) === this.period)
    },
    base() {
      return '/purchases/' + encodeURIComponent(this.mst) + '/' + this.period
    },
    selected() {
      return this.data.docs.find((d) => d.id === this.id)
    },
    editorKey() {
      return this.id + '-' + (this.selected ? this.selected.version : 0)
    },
    activeTab() {
      return this.tabs.find((t) => t.key === this.tab)
    },
    visible() {
      const q = this.search.toLocaleLowerCase('vi')
      return this.data.docs.filter(
        (d) =>
          (!this.status || d.status === this.status) &&
          [d.voucher_number, d.code, d.body.invoice, this.partner(d.body.supplier)]
            .join(' ')
            .toLocaleLowerCase('vi')
            .includes(q)
      )
    },
    paymentNumber() {
      const source = this.data.entries.find(entry => entry.id === this.payment.receipt)
      return (source && source.voucher_number) || this.payment.code
    },
    payables() {
      const byDoc = new Map()
      this.data.entries
        .filter((e) => e.credit === '331')
        .forEach((e) => {
          if (!byDoc.has(e.id)) byDoc.set(e.id, { ...e, amount: 0 })
          byDoc.get(e.id).amount += Number(e.amount)
        })
      return [...byDoc.values()].map(doc => {
        const payments = (this.data.payments || []).filter(p => p.receipt === doc.id)
        return { ...doc, payments, remaining: doc.amount - payments.reduce((sum, p) => sum + Number(p.amount), 0) }
      })
    },
    rowCount() {
      return {
        docs: this.visible,
        entries: this.data.entries,
        stock: this.data.stock,
        payables: this.payables
      }[this.tab].length
    }
  },
  created() {
    if (typeof registerWorkGuard === 'function') registerWorkGuard(this.mayLeaveWork)
    this.init()
  },
  mounted() {
    window.addEventListener('beforeunload', this.beforeUnload)
  },
  beforeDestroy() {
    if (typeof releaseWorkGuard === 'function') releaseWorkGuard(this.mayLeaveWork)
    window.removeEventListener('beforeunload', this.beforeUnload)
  },
  beforeRouteLeave(to, from, next) {
    next(!this.busy && this.canLeave())
  },
  methods: {
    money(n) {
      return Number(n).toLocaleString('vi-VN')
    },
    day(s) {
      return s.split('-').reverse().join('/')
    },
    monthLabel(s) {
      return s.slice(5, 7) + '/' + s.slice(0, 4)
    },
    partner(id) {
      const p = this.data.partners.find((p) => p.id === id)
      return p ? p.name : id
    },
    async init() {
      await this.run(async() => {
        this.scopes = await request.get('/purchases', { localErrors: true })
        this.loaded = true
        const target = this.$route.query.mst
        const scope = target ? this.scopes.find(s => s.mst === target) : this.scopes[0]
        if (scope) await this.load(scope.mst, scope.month.slice(0, 7))
        else if (target) this.error = 'Chưa được phân công kỳ mua hàng ở đơn vị này.'
      })
    },
    async load(mst, period) {
      this.mst = mst
      this.period = period
      this.ready = false
      this.data = empty()
      this.editing = false
      this.search = ''
      this.status = ''
      this.tab = 'docs'
      this.data = await request.get(this.base, { localErrors: true })
      this.ready = true
    },
    async run(task) {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try {
        await task()
      } catch (err) {
        const response = err.response
        const data = response && response.data
        const byCode = {
          client_upgrade_required: 'Phiên bản trình duyệt cần cập nhật để giữ đầy đủ phân bổ nhiều đích. Tải lại trang.',
          period_locked: 'Kỳ kế toán đã khóa, không thể thực hiện thao tác.',
          dependent_payment: 'Phiếu đã có chứng từ thanh toán liên quan chưa xử lý.',
          already_posted: 'Phiếu đã ghi sổ, không thể mở lại.',
          version_conflict: 'Dữ liệu phiếu đã thay đổi. Vui lòng tải lại.'
        }
        this.error =
          (data && (data.message || byCode[data.code])) ||
          'Không tải được dữ liệu. Kiểm tra kết nối và thử lại.'
      } finally {
        this.busy = false
      }
    },
    mayLeaveWork() {
      return !this.busy && this.canLeave()
    },
    canLeave() {
      return (
        !this.$refs.form ||
        !this.$refs.form.dirty ||
        window.confirm('Bỏ các thay đổi chưa lưu?')
      )
    },
    beforeUnload(e) {
      if (this.$refs.form && this.$refs.form.dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    },
    switchUnit(e) {
      const mst = e.target.value
      e.target.value = this.mst
      if (this.canLeave()) {
        this.run(() =>
          this.load(
            mst,
            this.scopes.find((s) => s.mst === mst).month.slice(0, 7)
          )
        )
      }
    },
    switchPeriod(e) {
      const period = e.target.value
      e.target.value = this.period
      if (this.canLeave()) this.run(() => this.load(this.mst, period))
    },
    beginPayment(doc) {
      this.error = ''
      this.payment = { id: crypto.randomUUID(), receipt: doc.id, code: doc.code, remaining: doc.remaining, amount: doc.remaining, bank: '112', date: '' }
    },
    submitPayment() {
      return this.run(async() => {
        const p = this.payment
        await request.post(this.base + '/' + p.receipt + '/payments', p, { localErrors: true })
        this.payment = null
        this.data = await request.get(this.base, { localErrors: true })
      })
    },
    create() {
      this.openDoc(crypto.randomUUID())
    },
    openDoc(id) {
      this.error = ''
      this.id = id
      this.editing = true
    },
    close() {
      if (this.canLeave()) {
        this.editing = false
        this.error = ''
      }
    },
    retry() {
      if (!this.canLeave()) return
      if (!this.mst) this.init()
      else this.run(() => this.load(this.mst, this.period))
    },
    refresh() {
      this.run(async() => {
        this.scopes = await request.get('/purchases', { localErrors: true })
        if (this.scope) this.data = await request.get(this.base, { localErrors: true })
        else if (this.scopes.length) await this.load(this.scopes[0].mst, this.scopes[0].month.slice(0, 7))
        else this.data = empty()
      })
    },
    command(cmd) {
      this.run(async() => {
        await request.post(this.base + '/' + this.id, {
          ...cmd,
          version: this.selected ? this.selected.version : 0
        }, { localErrors: true })
        this.data = await request.get(this.base, { localErrors: true })
        this.$message.success(
          {
            SAVE: 'Đã lưu nháp',
            SUBMIT: 'Đã gửi duyệt',
            RETURN: 'Đã trả lại',
            APPROVE: 'Đã duyệt',
            POST: 'Đã ghi sổ',
            REOPEN: 'Đã mở lại phiếu về nháp. Bắt buộc duyệt và ký lại trước khi ghi sổ.'
          }[cmd.action]
        )
      })
    }
  }
}
</script>
<style lang="scss" src="./purchase.scss"></style>
