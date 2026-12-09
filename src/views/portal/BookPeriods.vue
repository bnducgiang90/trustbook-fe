<template>
  <main class="tb-page">
    <header class="tb-heading"><h1>Khóa sổ theo kỳ</h1>
      <label class="bp-year">Năm<select v-model.number="year" @change="load"><option v-for="y in years" :key="y" :value="y">{{ y }}</option></select></label>
    </header>
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <p class="tb-help">Tháng đã khóa không nhận thêm, sửa hay xóa chứng từ có ngày trong tháng, ở mọi màn nhập. Chỉ quản trị đơn vị khóa và mở khóa được. Mở khóa cần ghi lý do.</p>
    <section class="tb-panel">
      <table class="tb-grid" data-testid="book-periods">
        <thead><tr><th>Tháng</th><th class="numeric">Chứng từ</th><th>Trạng thái</th><th>Người khóa</th><th class="bp-act">Thao tác</th></tr></thead>
        <tbody>
          <tr v-for="m in months" :key="m.month" :data-month="m.month.slice(0, 7)">
            <td>Tháng {{ Number(m.month.slice(5, 7)) }}/{{ m.month.slice(0, 4) }}</td>
            <td class="numeric">{{ m.vouchers }}</td>
            <td><status-text :class="['bp-state', m.locked_at ? 'is-locked' : 'is-open']" :text="m.locked_at ? 'Đã khóa sổ' : 'Đang mở'" /></td>
            <td>{{ m.locked_at ? m.locked_by + ', ' + time(m.locked_at) : '' }}</td>
            <td class="bp-act">
              <template v-if="manager">
                <row-action v-if="!m.locked_at" icon="el-icon-lock" label="Khóa sổ" :disabled="busy || future(m)" @click="lock(m)" />
                <row-action v-else icon="el-icon-unlock" label="Mở khóa" :disabled="busy" @click="ask(m)" />
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
    <section class="tb-panel"><div class="tb-section"><h2>Nhật ký khóa sổ</h2></div>
      <ul class="bp-log">
        <li v-for="(g, i) in log" :key="i">{{ time(g.at) }}: {{ g.actor }} {{ g.action === 'lock' ? 'khóa' : 'mở khóa' }} tháng {{ Number(g.month.slice(5, 7)) }}/{{ g.month.slice(0, 4) }}<span v-if="g.reason">. Lý do: {{ g.reason }}</span></li>
        <li v-if="!log.length" class="tb-help">Chưa có lần khóa hay mở khóa nào trong năm.</li>
      </ul>
    </section>
    <el-dialog :visible="!!opening" title="Mở khóa sổ" custom-class="tb-dialog" width="480px" @close="opening = null">
      <form v-if="opening" class="tb-editor" @submit.prevent="unlock">
        <p>Mở khóa tháng {{ Number(opening.month.slice(5, 7)) }}/{{ opening.month.slice(0, 4) }}. Sau khi sửa xong, nên khóa lại.</p>
        <label>Lý do mở khóa<textarea v-model.trim="reason" rows="3" minlength="5" maxlength="500" required /></label>
        <div class="bp-dialog-actions"><button type="button" class="tb-secondary" @click="opening = null">Hủy</button><button class="tb-primary" :disabled="busy || reason.length < 5">Mở khóa</button></div>
      </form>
    </el-dialog>
  </main>
</template>

<script>
import request from '@/utils/request'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'
const local = { localErrors: true }

// Spec P12: monthly lock of the books for the selected unit.
export default {
  components: { StatusText, RowAction },
  name: 'BookPeriods',
  data: () => ({ year: new Date().getFullYear(), months: [], log: [], manager: false, busy: false, error: '', opening: null, reason: '' }),
  computed: {
    years() { const y = new Date().getFullYear(); return [y - 2, y - 1, y, y + 1].filter((v, i, a) => a.indexOf(v) === i) }
  },
  created() { this.load() },
  methods: {
    time: v => v ? new Date(v).toLocaleString('vi-VN') : '',
    future(m) { return new Date(m.month + 'T00:00:00') > new Date() },
    async run(work) {
      this.busy = true; this.error = ''
      try { await work() } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Chưa thực hiện được. Thử lại sau.' } finally { this.busy = false }
    },
    load() {
      return this.run(async() => {
        const r = await request.get('/portal/periods', { params: { year: this.year }, ...local })
        this.months = r.months; this.log = r.log; this.manager = r.manager
      })
    },
    async lock(m) {
      try {
        await this.$confirm('Khóa sổ tháng ' + Number(m.month.slice(5, 7)) + '/' + m.month.slice(0, 4) + '? Không ai thêm, sửa hay xóa chứng từ trong tháng này cho tới khi mở khóa.', 'Khóa sổ', { confirmButtonText: 'Khóa sổ', cancelButtonText: 'Hủy' })
      } catch { return }
      await this.run(async() => { await request.post('/portal/periods/lock', { month: m.month }, local) })
      await this.load()
    },
    ask(m) { this.opening = m; this.reason = '' },
    async unlock() {
      const m = this.opening
      await this.run(async() => { await request.post('/portal/periods/unlock', { month: m.month, reason: this.reason }, local); this.opening = null })
      await this.load()
    }
  }
}
</script>

<style scoped>
.tb-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.bp-year select { margin-left: 8px; min-height: 36px; }
.bp-act { text-align: right; }
.bp-log { margin: 0; padding: 8px 20px 14px; list-style: none; }
.bp-log li { padding: 6px 0; border-bottom: 1px solid var(--tb-line); }
.bp-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 12px; }
</style>
