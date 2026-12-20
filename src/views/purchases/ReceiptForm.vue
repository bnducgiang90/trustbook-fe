<template>
  <section class="receipt-pane">
    <header class="pane-head">
      <div>
        <button class="back" @click="$emit('close')">
          ← Danh sách chứng từ
        </button>
        <h2>{{ doc ? (doc.voucher_number || 'Phiếu nhập kho (chưa cấp số)') : 'Lập phiếu nhập kho' }}</h2>
        <p>
          Số chứng từ: {{ doc && doc.voucher_number ? doc.voucher_number : 'Chưa cấp (cấp khi duyệt)' }}
          · STT ghi sổ: {{ doc && doc.stt_gs != null ? doc.stt_gs : 'Chưa cấp (cấp khi ghi sổ)' }}
        </p>
      </div>
      <span :class="['status', status]">{{ labels[status] }}</span>
    </header>
    <form @submit.prevent="save">
      <div class="receipt-fields">
        <label>Nhà cung cấp<select
          v-model="form.supplier"
          :disabled="!editable"
          required
        >
          <option value="" disabled>Chọn nhà cung cấp</option>
          <option v-for="p in partners" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
          <option
            v-if="
              form.supplier && !partners.some((p) => p.id === form.supplier)
            "
            :value="form.supplier"
          >
            {{ form.supplier }}
          </option>
        </select></label>
        <label>Ngày hạch toán<input
          v-model="form.date"
          type="date"
          :disabled="!editable"
          required
        ></label>
        <label>Ký hiệu hóa đơn<input
          v-model.trim="form.series"
          maxlength="20"
          :disabled="!editable"
          required
        ></label>
        <label>Số hóa đơn<input
          v-model.trim="form.invoice"
          maxlength="15"
          :disabled="!editable"
          required
        ></label>
        <label>Ngày hóa đơn<input
          v-model="form.invoiceDate"
          type="date"
          :disabled="!editable"
          required
        ></label>
        <label>Diễn giải<input
          v-model.trim="form.note"
          maxlength="150"
          :disabled="!editable"
        ></label>
      </div>
      <h3>Hàng nhập kho</h3>
      <div class="scroll">
        <table class="lines">
          <thead>
            <tr>
              <th>Vật tư · Kho · TK Nợ</th>
              <th>Số lượng</th>
              <th>Đơn giá (VND)</th>
              <th>VAT (%)</th>
              <th class="right">Thành tiền (VND)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, index) in form.lines" :key="line.key">
              <td>
                <select
                  :value="itemKey(line)"
                  :disabled="!editable"
                  required
                  :aria-label="'Vật tư dòng ' + (index + 1)"
                  @change="pick(line, $event.target.value)"
                >
                  <option value="" disabled>Chọn vật tư và kho</option>
                  <option
                    v-for="i in items"
                    :key="itemKey(i)"
                    :value="itemKey(i)"
                  >
                    {{ i.sku }} · {{ i.name }} · {{ i.warehouse }} ·
                    {{ i.account }}
                  </option>
                  <option
                    v-if="
                      line.sku &&
                        !items.some((i) => itemKey(i) === itemKey(line))
                    "
                    :value="itemKey(line)"
                  >
                    {{ line.sku }} · {{ line.warehouse }} · {{ line.account }}
                  </option>
                </select>
              </td>
              <td>
                <input
                  v-model="line.qty"
                  type="number"
                  min="0.001"
                  step="0.001"
                  :disabled="!editable"
                  required
                  aria-label="Số lượng"
                >
              </td>
              <td>
                <input
                  v-model="line.price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  :disabled="!editable"
                  required
                  aria-label="Đơn giá (VND)"
                >
              </td>
              <td>
                <input
                  v-model="line.vat"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  :disabled="!editable"
                  required
                  aria-label="Thuế suất"
                >
              </td>
              <td class="right">{{ money(net(line)) }}</td>
              <td>
                <button
                  v-if="editable && form.lines.length > 1"
                  type="button"
                  class="back"
                  :aria-label="'Xóa dòng ' + (index + 1)"
                  @click="form.lines.splice(index, 1)"
                >
                  ×
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <button
        v-if="editable"
        type="button"
        class="back"
        :disabled="form.lines.length >= 100"
        @click="form.lines.push(blank())"
      >
        ＋ Thêm dòng hàng
      </button>
      <div class="totals">
        <span>Tiền hàng (VND) <b>{{ money(totals.net) }}</b></span><span>Thuế GTGT (VND) <b>{{ money(totals.tax) }}</b></span><strong>Phải trả NCC (VND) <b>{{ money(totals.net + totals.tax) }}</b></strong>
      </div>
      <div v-if="open" class="actions">
        <button v-if="editable" type="submit" class="secondary">
          Lưu nháp
        </button>
        <button
          v-if="editable && doc"
          type="button"
          class="primary"
          :disabled="dirty"
          @click="act('SUBMIT')"
        >
          Gửi duyệt
        </button>
        <template v-if="reviewer && doc && !doc.mine && status === 'PENDING'">
          <button
            type="button"
            class="secondary"
            @click="returning = !returning"
          >
            Trả lại
          </button>
          <button type="button" class="primary" @click="act('APPROVE')">
            Duyệt chứng từ
          </button>
        </template>
        <button
          v-if="reviewer && doc && !doc.mine && status === 'APPROVED'"
          type="button"
          class="primary"
          @click="act('POST')"
        >
          Ghi sổ
        </button>
        <button
          v-if="canReopenDoc"
          type="button"
          class="secondary"
          data-testid="purchase-reopen-open"
          @click="openReopen"
        >
          Mở lại phiếu đã duyệt
        </button>
      </div>
      <div v-if="reopening && canReopenDoc" class="return-box" data-testid="purchase-reopen-box">
        <p>
          <strong>Số chứng từ:</strong> {{ doc.voucher_number || 'Chưa cấp' }} ·
          <strong>Phiên bản:</strong> v{{ doc.version }} ·
          Mở lại sẽ xóa hiệu lực duyệt/ký, đưa phiếu về Nháp; bắt buộc duyệt và ký lại đúng phiên bản trước khi ghi sổ.
        </p>
        <label>Lý do mở lại (1–500 ký tự)<input v-model.trim="reopenReason" maxlength="500" data-testid="purchase-reopen-reason"></label>
        <button
          type="button"
          class="primary"
          :disabled="!validReopenReason"
          data-testid="purchase-reopen-submit"
          @click="confirmReopen"
        >
          Xác nhận mở lại
        </button>
        <button type="button" class="secondary" @click="reopening = false">Hủy</button>
      </div>
      <div v-if="returning" class="return-box">
        <label>Lý do trả lại<input v-model.trim="reason" maxlength="500"></label><button
          type="button"
          class="secondary"
          :disabled="!reason"
          @click="act('RETURN', reason)"
        >
          Xác nhận trả lại
        </button>
      </div>
    </form>
    <div v-if="doc" class="audit">
      <h3>Lịch sử xử lý</h3>
      <p v-for="(event, i) in doc.history" :key="i">
        <b>{{ events[event.action] }}</b> · {{ event.actor }} ·
        {{ new Date(event.at).toLocaleString('vi-VN') }}
        <span v-if="event.reason">- {{ event.reason }}</span>
      </p>
    </div>
  </section>
</template>
<script>
import Big from 'big.js'
const labels = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  POSTED: 'Đã ghi sổ'
}
export default {
  props: {
    doc: { type: Object, default: null },
    items: { type: Array, required: true },
    partners: { type: Array, required: true },
    period: { type: String, required: true },
    reviewer: Boolean,
    open: Boolean
  },
  data() {
    const now = new Date()
    const today =
      this.period ===
      [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0')].join('-')
        ? this.period + '-' + String(now.getDate()).padStart(2, '0')
        : this.period + '-01'
    const form = this.doc
      ? JSON.parse(JSON.stringify(this.doc.body))
      : {
        date: today,
        invoiceDate: today,
        supplier: '',
        series: '',
        invoice: '',
        note: '',
        lines: [this.blank()]
      }
    form.lines.forEach((l) => {
      const id = l.lineId || l.key || this.key()
      l.key = l.key || id
      l.lineId = id
    })
    return {
      form,
      original: JSON.stringify(form),
      labels,
      returning: false,
      reason: '',
      reopening: false,
      reopenReason: '',
      reopenRequestId: '',
      events: {
        SAVE: 'Lưu nháp',
        SUBMIT: 'Gửi duyệt',
        APPROVE: 'Duyệt',
        RETURN: 'Trả lại',
        POST: 'Ghi sổ',
        REOPEN: 'Mở lại'
      }
    }
  },
  computed: {
    status() {
      return this.doc ? this.doc.status : 'DRAFT'
    },
    editable() {
      return (
        this.open && this.status === 'DRAFT' && (!this.doc || this.doc.mine)
      )
    },
    canReopenDoc() {
      return Boolean(this.open && this.doc && !this.doc.mine && this.status === 'APPROVED' && (this.doc.may_reopen || this.doc.can_reopen))
    },
    validReopenReason() {
      const text = String(this.reopenReason || '').trim()
      return text.length >= 1 && text.length <= 500
    },
    dirty() {
      return this.original !== JSON.stringify(this.form)
    },
    totals() {
      return this.form.lines.reduce(
        (sum, l) => {
          const net = this.net(l)
          const tax = Number(
            Big(net)
              .times(l.vat || 0)
              .div(100)
              .round(0, 1)
          )
          return { net: sum.net + net, tax: sum.tax + tax }
        },
        { net: 0, tax: 0 }
      )
    }
  },
  methods: {
    money(n) {
      return Number(n).toLocaleString('vi-VN')
    },
    net(l) {
      return Number(
        Big(l.qty || 0)
          .times(l.price || 0)
          .round(0, 1)
      )
    },
    key() {
      return crypto.randomUUID()
    },
    blank() {
      const id = this.key()
      return {
        key: id,
        lineId: id,
        sku: '',
        warehouse: '',
        group: '',
        account: '',
        qty: 1,
        price: '',
        vat: 0
      }
    },
    itemKey(i) {
      return i.sku
        ? JSON.stringify([i.sku, i.warehouse, i.group, i.account])
        : ''
    },
    pick(line, key) {
      const [sku, warehouse, group, account] = JSON.parse(key)
      Object.assign(line, { sku, warehouse, group, account })
    },
    openReopen() {
      this.reopening = !this.reopening
      this.reopenReason = ''
      this.reopenRequestId = this.key()
    },
    confirmReopen() {
      const reason = String(this.reopenReason || '').trim()
      if (!reason || reason.length > 500) return
      const requestId = this.reopenRequestId || this.key()
      this.$emit('command', { action: 'REOPEN', reason, requestId })
      this.reopening = false
    },
    act(action, reason) {
      this.$emit('command', { action, reason })
    },
    save() {
      const lines = this.form.lines.map(
        ({ lineId, key, allocations, sku, warehouse, group, account, qty, price, vat }) => {
          const out = {
            lineId: lineId || key,
            sku,
            warehouse,
            group,
            account,
            qty,
            price,
            vat
          }
          if (Array.isArray(allocations) && allocations.length) out.allocations = allocations
          return out
        }
      )
      this.$emit('command', { action: 'SAVE', draft: { ...this.form, lines }})
    }
  }
}
</script>
