<template>
  <div class="copy" data-testid="ops-plan-copy">
    <p class="copy-intro">
      Câu chữ của thẻ gói và bảng so sánh trên trang Bảng giá. Giá, số đơn vị và số người dùng lấy từ bảng giá, không sửa ở đây.
      Một người gửi đề xuất, người khác có quyền duyệt mới xuất bản được.
    </p>

    <section v-if="published" class="copy-state">
      <p>Đang hiển thị <strong>phiên bản {{ published.version }}</strong><span v-if="published.decided_at">, xuất bản lúc {{ time(published.decided_at) }}</span><span v-if="published.decided_by">, người duyệt {{ published.decided_name || published.decided_by }}</span>.</p>
    </section>

    <section v-if="proposed" class="copy-proposal">
      <h3>Đề xuất phiên bản {{ proposed.version }} chờ duyệt</h3>
      <p>Người đề xuất {{ proposed.proposed_name || proposed.proposed_by }}, lúc {{ time(proposed.created_at) }}. Lý do: {{ proposed.note }}</p>
      <div class="copy-actions">
        <el-button size="small" @click="preview = preview === 'proposed' ? '' : 'proposed'">{{ preview === 'proposed' ? 'Ẩn xem trước' : 'Xem trước đề xuất' }}</el-button>
        <template v-if="proposed.proposed_by === me.uid">
          <el-button size="small" :disabled="busy" @click="decide(false)">Rút đề xuất</el-button>
          <span class="muted">Chờ người khác duyệt</span>
        </template>
        <template v-else-if="(me.roles || []).some(r => r === 'admin' || r === 'sales_approver')">
          <el-button size="small" type="primary" :disabled="busy" @click="decide(true)">Xuất bản</el-button>
          <el-button size="small" :disabled="busy" @click="decide(false)">Từ chối</el-button>
        </template>
        <span v-else class="muted">Chờ người có quyền duyệt</span>
      </div>
      <div v-if="preview === 'proposed'" class="tb-site copy-preview"><compare-table :offers="offers" :content="proposed.content" /></div>
    </section>

    <section v-if="draft" class="copy-edit" :aria-disabled="String(Boolean(proposed))">
      <h3>Soạn phiên bản mới</h3>
      <p v-if="proposed" class="muted">Đang có đề xuất chờ duyệt. Xuất bản, từ chối hoặc rút đề xuất đó trước khi soạn bản mới.</p>
      <fieldset :disabled="Boolean(proposed) || busy">
        <h4>Thẻ gói</h4>
        <div class="copy-plans">
          <div v-for="plan in draft.plans" :key="plan.key" class="copy-plan">
            <strong>{{ plan.key }}</strong>
            <label>Đối tượng<input v-model="plan.audience" maxlength="60"></label>
            <label>Mô tả<textarea v-model="plan.desc" rows="3" maxlength="200" /></label>
            <label>Tính năng, mỗi dòng một ý<textarea :value="plan.features.join('\n')" rows="4" @input="plan.features = lines($event.target.value)" /></label>
          </div>
        </div>

        <h4>Bảng so sánh</h4>
        <div v-for="(group, g) in draft.groups" :key="'g' + g" class="copy-group">
          <div class="copy-group-head">
            <label>Tên nhóm<input v-model="group.name" maxlength="80"></label>
            <el-button size="mini" :disabled="g === 0" @click="move(draft.groups, g, -1)">Lên</el-button>
            <el-button size="mini" :disabled="g === draft.groups.length - 1" @click="move(draft.groups, g, 1)">Xuống</el-button>
            <el-button size="mini" :disabled="draft.groups.length === 1" @click="draft.groups.splice(g, 1)">Xóa nhóm</el-button>
          </div>
          <table class="copy-rows">
            <thead><tr><th>Dòng</th><th v-for="plan in draft.plans" :key="plan.key">{{ plan.key }}</th><th /></tr></thead>
            <tbody>
              <tr v-for="(row, r) in group.rows" :key="'r' + r">
                <td><input v-model="row.label" maxlength="80" aria-label="Tên dòng"></td>
                <td v-if="row.limit" :colspan="draft.plans.length" class="muted">Lấy từ bảng giá: {{ row.limit === 'units' ? 'số đơn vị' : 'số người dùng' }}</td>
                <template v-else>
                  <td v-for="(cell, c) in row.cells" :key="c">
                    <input v-model="cell.t" maxlength="80" :aria-label="'Ô ' + draft.plans[c].key">
                    <select v-model="cell.kind" :aria-label="'Loại ô ' + draft.plans[c].key"><option v-for="(text, kind) in KINDS" :key="kind" :value="kind">{{ text }}</option></select>
                  </td>
                </template>
                <td class="copy-row-actions">
                  <span class="row-actions">
                    <row-action icon="el-icon-top" label="Lên" :disabled="r === 0" @click="move(group.rows, r, -1)" />
                    <row-action icon="el-icon-bottom" label="Xuống" :disabled="r === group.rows.length - 1" @click="move(group.rows, r, 1)" />
                    <row-action icon="el-icon-delete" label="Xóa" tone="danger" :disabled="group.rows.length === 1" @click="group.rows.splice(r, 1)" />
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          <el-button size="mini" @click="group.rows.push(newRow())">Thêm dòng</el-button>
        </div>
        <el-button size="small" @click="draft.groups.push({ name: '', rows: [newRow()] })">Thêm nhóm</el-button>

        <div class="copy-submit">
          <label>Lý do thay đổi<textarea v-model="note" rows="2" maxlength="500" /></label>
          <div class="copy-actions">
            <el-button size="small" @click="preview = preview === 'draft' ? '' : 'draft'">{{ preview === 'draft' ? 'Ẩn xem trước' : 'Xem trước bản đang soạn' }}</el-button>
            <el-button size="small" @click="reset">Bỏ thay đổi</el-button>
            <el-button size="small" type="primary" @click="propose">Gửi đề xuất</el-button>
          </div>
        </div>
      </fieldset>
      <div v-if="preview === 'draft'" class="tb-site copy-preview"><compare-table :offers="offers" :content="draft" /></div>
    </section>

    <section class="copy-history">
      <h3>Lịch sử phiên bản</h3>
      <el-table :data="history" size="small" empty-text="Chưa có phiên bản">
        <el-table-column label="Phiên bản" prop="version" width="90" />
        <el-table-column label="Trạng thái" width="120"><template slot-scope="{row}"><status-text :text="STATES[row.state] || row.state" /></template></el-table-column>
        <el-table-column label="Đề xuất" width="150"><template slot-scope="{row}">{{ row.proposed_name || row.proposed_by }}</template></el-table-column>
        <el-table-column label="Quyết định" width="150"><template slot-scope="{row}">{{ row.decided_name || row.decided_by }}</template></el-table-column>
        <el-table-column label="Lúc" width="160"><template slot-scope="{row}">{{ time(row.decided_at || row.created_at) }}</template></el-table-column>
        <el-table-column label="Lý do đề xuất" prop="note" min-width="200" />
        <el-table-column label="Ghi chú quyết định" prop="decision_note" min-width="200" />
      </el-table>
    </section>
  </div>
</template>

<script>
import request from '@/utils/request'
import CompareTable from '@/views/commerce/site/CompareTable'
import { contentOf } from '@/views/commerce/site/planCopy'
import { loadCatalog } from '@/views/commerce/site/catalog'
// Site tokens are scoped under .tb-site, so the preview looks the same as on the pricing page.
import '@/views/commerce/site/site.scss'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'

const local = { localErrors: true }
const KINDS = { text: 'Mô tả', inc: 'Bao gồm', quote: 'Hạn mức hoặc báo giá', no: 'Chưa cung cấp', pending: 'Chưa chốt' }
const STATES = { proposed: 'Chờ duyệt', published: 'Đang hiển thị', superseded: 'Đã thay thế', rejected: 'Không dùng' }

export default {
  name: 'PlanCopyEditor',
  components: { StatusText, RowAction, CompareTable },
  props: { me: { type: Object, required: true }},
  data: () => ({ KINDS, STATES, published: null, proposed: null, history: [], draft: null, note: '', preview: '', busy: false, offers: {} }),
  created() {
    this.load()
    loadCatalog().then(rows => { this.offers = Object.fromEntries(rows.map(row => [row.plan, row])) }).catch(() => { this.offers = {} })
  },
  methods: {
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    lines(text) { return text.split('\n').map(line => line.trim()).filter(Boolean) },
    newRow() { return { label: '', cells: [0, 1, 2, 3].map(() => ({ t: '', kind: 'text' })) } },
    move(list, index, step) { list.splice(index + step, 0, list.splice(index, 1)[0]) },
    message(e) { return (e.response && e.response.data && e.response.data.message) || 'Không thể hoàn tất. Tải lại và kiểm tra trạng thái.' },
    async load() {
      const data = await request.get('/commerce/ops/plan-copy', local)
      this.published = data.published
      this.proposed = data.proposed
      this.history = data.history
      this.reset()
    },
    reset() {
      const source = this.published ? this.published.content : null
      this.draft = source ? contentOf(source.plans, source.groups) : null
      this.note = ''
    },
    async act(work, done) {
      if (this.busy) return
      this.busy = true
      try {
        await work()
        this.$message.success(done)
        this.preview = ''
        await this.load()
      } catch (e) {
        this.$message.error(this.message(e))
      } finally {
        this.busy = false
      }
    },
    propose() {
      return this.act(() => request.post('/commerce/ops/plan-copy', { content: this.draft, note: this.note }, local), 'Đã gửi đề xuất. Cần người khác duyệt để xuất bản.')
    },
    async decide(approve) {
      const own = this.proposed.proposed_by === this.me.uid
      let note = ''
      if (!approve && !own) {
        try {
          note = (await this.$prompt('Lý do từ chối', 'Từ chối đề xuất', { inputValidator: v => (v || '').trim().length >= 5 || 'Ghi ít nhất 5 ký tự' })).value
        } catch (e) {
          return
        }
      }
      const done = approve ? 'Đã xuất bản. Trang Bảng giá dùng phiên bản mới.' : own ? 'Đã rút đề xuất.' : 'Đã từ chối đề xuất.'
      return this.act(() => request.post('/commerce/ops/plan-copy/' + this.proposed.version + '/decide', { approve, note }, local), done)
    }
  }
}
</script>

<style scoped>
.copy { display: flex; flex-direction: column; gap: 18px; }
.copy-intro { margin: 0; color: #3D4659; max-width: 80ch; }
.copy section { padding: 16px; background: #fff; border: 1px solid #D5DAE5; border-radius: 6px; }
.copy-state p, .copy-proposal p { margin: 0 0 8px; }
.copy h3 { margin: 0 0 10px; font-size: 16px; color: #1B2E6E; }
.copy h4 { margin: 18px 0 8px; font-size: 14px; }
.copy fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.copy label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 600; color: #101828; }
.copy input, .copy textarea, .copy select { font: inherit; font-weight: 400; font-size: 13px; padding: 6px 8px; border: 1px solid #C3C9D6; border-radius: 4px; color: #101828; background: #fff; }
.copy textarea { resize: vertical; }
.copy-plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.copy-plan { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid #D5DAE5; border-radius: 6px; }
.copy-group { margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid #D5DAE5; }
.copy-group-head { display: flex; align-items: flex-end; gap: 6px; margin-bottom: 8px; }
.copy-group-head label { flex: 0 1 360px; }
.copy-rows { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
.copy-rows th { text-align: left; font-size: 12px; color: #3D4659; padding: 4px; border-bottom: 1px solid #D5DAE5; }
.copy-rows td { padding: 4px; vertical-align: top; }
.copy-rows td input { width: 100%; box-sizing: border-box; }
.copy-rows td select { width: 100%; margin-top: 4px; }
.copy-row-actions { white-space: nowrap; }
.copy-row-actions .el-button + .el-button { margin-left: 4px; }
.copy-submit { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
.copy-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.copy-actions .el-button + .el-button { margin-left: 0; }
.copy-preview { margin-top: 14px; }
.muted { color: #3D4659; font-size: 13px; }
</style>
