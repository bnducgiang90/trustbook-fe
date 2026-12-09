<template>
  <div class="books">
    <p class="tab-help">Sổ của khách mới mở ngay sau thanh toán hoặc khi bắt đầu dùng thử. Chỉ các yêu cầu dưới đây cần kiểm tra trước. Nhận xử lý trước khi kiểm tra. Cần thêm giấy tờ thì bấm Cần bổ sung: khách nhận thư E19 và trả lời ngay trên trang Gói dịch vụ.</p>
    <el-table :data="rows" size="small" row-key="id" empty-text="Không có yêu cầu mở sổ" data-testid="ops-books">
      <el-table-column type="expand">
        <template slot-scope="{row}">
          <div class="book-detail">
            <section>
              <h4>Tra cứu MST</h4>
              <p v-if="lookupOf(row)">Lúc gửi: {{ lookupOf(row).name }}, {{ lookupOf(row).address }}, trạng thái {{ statusText(lookupOf(row).status) }}</p>
              <p v-else class="muted">Lúc gửi: chưa tra cứu được.</p>
              <p v-if="fresh[row.id]">Bây giờ: {{ fresh[row.id] }}</p>
              <el-button size="mini" :disabled="busy" @click="lookupNow(row)">Tra cứu lại</el-button>
              <p v-if="row.open_note" class="muted">{{ row.open_note }}</p>
            </section>
            <section>
              <h4>Giấy tờ khách gửi</h4>
              <p v-if="!filesOf(row).length" class="muted">Chưa có tệp.</p>
              <ul v-else class="plain"><li v-for="f in filesOf(row)" :key="f.id"><button type="button" class="link" @click="open(f.id)">{{ f.name }}</button> <span class="muted">{{ size(f.size) }}</span></li></ul>
              <template v-if="row.info_request">
                <h4>Đã yêu cầu bổ sung</h4>
                <p>{{ row.info_request }}</p>
                <h4>Khách trả lời</h4>
                <p :class="{ muted: !row.info_reply }">{{ row.info_reply || 'Chưa trả lời.' }}</p>
              </template>
            </section>
            <section>
              <h4>Lịch sử</h4>
              <ol class="plain">
                <li v-for="(h, i) in historyOf(row)" :key="i">{{ time(h.at) }}: {{ STATES[h.state] || h.state }}<span v-if="h.note">, {{ h.note }}</span></li>
              </ol>
            </section>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="MST" width="130"><template slot-scope="{row}"><span class="mono">{{ row.mst }}</span></template></el-table-column>
      <el-table-column label="Đơn vị" min-width="190">
        <template slot-scope="{row}">{{ row.name }}
          <p v-if="row.exists_in_books" class="warn">MST đã có sổ trên TrustBook. Dùng quy trình cấp quyền vào sổ hiện hữu.</p>
        </template>
      </el-table-column>
      <el-table-column label="Không gian" min-width="150"><template slot-scope="{row}">{{ row.workspace_name }}, gói {{ row.plan || 'chưa có' }}<span v-if="row.transfer_code"><br>Đơn {{ row.transfer_code }}</span></template></el-table-column>
      <el-table-column label="Ngày mở sổ" width="105" prop="opened" />
      <el-table-column label="Trạng thái" min-width="160">
        <template slot-scope="{row}">
          <status-text tag="strong" :text="STATES[row.status]" />
          <span v-if="row.assignee_name" class="muted"><br>{{ row.assignee === me.uid ? 'Bạn' : row.assignee_name }} xử lý</span>
          <span class="muted"><br>Gửi {{ time(row.created_at) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="Thao tác" width="150" align="center">
        <template slot-scope="{row}">
          <span v-if="['pending', 'in_review'].includes(row.status)" class="row-actions">
            <row-action v-if="row.status === 'pending'" icon="el-icon-s-claim" label="Nhận xử lý" :disabled="busy" @click="take(row)" />
            <row-action icon="el-icon-circle-check" label="Mở sổ" :disabled="busy" @click="$emit('decide', row, true)" />
            <row-action icon="el-icon-circle-close" label="Từ chối" tone="danger" :disabled="busy" @click="$emit('decide', row, false)" />
            <row-action icon="el-icon-document-add" label="Cần bổ sung" :disabled="busy" @click="ask(row)" />
          </span>
          <span v-else-if="row.status === 'need_info'" class="muted">Chờ khách bổ sung</span>
        </template>
      </el-table-column>
    </el-table>

    <h3 class="later-title">Đối chiếu sau mở sổ</h3>
    <p class="tab-help">Các sổ dưới đây đã mở ngay cho khách. Đối chiếu từng điểm rồi ghi kết quả. Chọn Có vấn đề thì khách nhận thông báo và nhân viên liên hệ qua email.</p>
    <el-table :data="later" size="small" row-key="id" empty-text="Không có sổ cần đối chiếu" data-testid="ops-check-later">
      <el-table-column label="MST" width="130"><template slot-scope="{row}"><span class="mono">{{ row.mst }}</span></template></el-table-column>
      <el-table-column label="Đơn vị" min-width="200">
        <template slot-scope="{row}">{{ row.name }}<span v-if="row.trial" class="muted">, dùng thử</span>
          <p class="muted">{{ row.address }}</p>
          <p class="warn">{{ row.verify_note }}</p>
        </template>
      </el-table-column>
      <el-table-column label="Bên mua" min-width="160"><template slot-scope="{row}">{{ row.buyer || row.workspace_name }}<span v-if="row.buyer_tax" class="muted"><br>MST {{ row.buyer_tax }}</span></template></el-table-column>
      <el-table-column label="Mở sổ lúc" width="150"><template slot-scope="{row}">{{ time(row.reviewed_at) }}</template></el-table-column>
      <el-table-column label="Thao tác" width="130" align="center">
        <template slot-scope="{row}">
          <span class="row-actions">
            <row-action icon="el-icon-refresh" label="Tra cứu lại" :disabled="busy" @click="lookupLater(row)" />
            <row-action icon="el-icon-check" label="Khớp" :disabled="busy" @click="check(row, 'ok')" />
            <row-action icon="el-icon-warning-outline" label="Có vấn đề" tone="danger" :disabled="busy" @click="check(row, 'problem')" />
          </span>
          <p v-if="fresh[row.id]" class="muted">{{ fresh[row.id] }}</p>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog :visible.sync="checking" :title="result === 'ok' ? 'Ghi nhận đã đối chiếu' : 'Ghi nhận có vấn đề'" width="520px" append-to-body>
      <label class="field" for="book-check-note">{{ result === 'ok' ? 'Đã đối chiếu những gì' : 'Vấn đề cần làm rõ với khách' }}</label>
      <el-input id="book-check-note" v-model="note" type="textarea" :rows="3" maxlength="500" show-word-limit />
      <span slot="footer">
        <el-button size="small" @click="checking = false">Hủy</el-button>
        <el-button size="small" type="primary" :disabled="busy || note.trim().length < 5" @click="sendCheck">Lưu kết quả</el-button>
      </span>
    </el-dialog>

    <el-dialog :visible.sync="asking" title="Yêu cầu khách bổ sung hồ sơ" width="520px" append-to-body>
      <label class="field" for="book-info-message">Nội dung khách cần bổ sung (khách đọc được trong thư và trên trang Gói dịch vụ)</label>
      <el-input id="book-info-message" v-model="message" type="textarea" :rows="4" maxlength="1000" show-word-limit />
      <span slot="footer">
        <el-button size="small" @click="asking = false">Hủy</el-button>
        <el-button size="small" type="primary" :disabled="busy || message.trim().length < 10" @click="sendAsk">Gửi yêu cầu bổ sung</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import request from '@/utils/request'
import { openFile } from './files'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'

const local = { localErrors: true }
export const STATES = {
  awaiting_payment: 'Chờ thanh toán', pending: 'Chờ nhận xử lý', in_review: 'Đang xử lý', need_info: 'Chờ khách bổ sung',
  approved: 'Đã mở sổ', declined: 'Không duyệt', file: 'Khách gửi tệp'
}
function parse(text, fallback) { try { return text ? JSON.parse(text) : fallback } catch (e) { return fallback } }

// Spec P5, R5.3: the legal queue of book requests.
export default {
  components: { StatusText, RowAction },
  name: 'BookQueue',
  props: { rows: { type: Array, required: true }, me: { type: Object, required: true }, busy: { type: Boolean, default: false }},
  data: () => ({ STATES, fresh: {}, asking: false, message: '', row: null, later: [], checking: false, result: 'ok', note: '' }),
  created() { this.loadLater() },
  methods: {
    // Open first, check after: books that opened at once and still need a staff check.
    async loadLater() {
      try { this.later = await request.get('/commerce/ops/book-reviews/check-later', local) } catch (e) { this.later = [] }
    },
    lookupLater(row) { this.lookupNow(row) },
    check(row, result) { this.row = row; this.result = result; this.note = ''; this.checking = true },
    sendCheck() {
      const row = this.row
      this.$emit('run', async() => {
        await request.post('/commerce/ops/book-reviews/' + row.id + '/checked', { result: this.result, note: this.note }, local)
        this.checking = false
        await this.loadLater()
        return this.result === 'ok' ? 'Đã ghi nhận đối chiếu.' : 'Đã ghi nhận vấn đề và báo cho khách.'
      })
    },
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    size(n) { return Math.max(1, Math.round(Number(n) / 1024)) + ' KB' },
    lookupOf(row) { return parse(row.lookup, null) },
    filesOf(row) { return parse(row.files, []) },
    historyOf(row) { return parse(row.history, []) },
    statusText(s) { return s === 'active' ? 'đang hoạt động' : s === 'ceased' ? 'ngừng hoạt động' : (s || 'không rõ') },
    async lookupNow(row) {
      try {
        const r = await request.get('/commerce/tax/' + encodeURIComponent(row.mst), local)
        this.$set(this.fresh, row.id, r.found ? r.record.name + ', ' + r.record.address + ', trạng thái ' + this.statusText(r.record.status) : 'Chưa tra cứu được.')
      } catch (e) { this.$set(this.fresh, row.id, 'Chưa tra cứu được.') }
    },
    open(id) { openFile(id).catch(() => this.$message.error('Không mở được tệp.')) },
    take(row) { this.$emit('run', async() => { await request.post('/commerce/ops/book-reviews/' + row.id + '/take', {}, local); return 'Đã nhận xử lý.' }) },
    ask(row) { this.row = row; this.message = ''; this.asking = true },
    sendAsk() {
      const row = this.row
      this.$emit('run', async() => {
        await request.post('/commerce/ops/book-reviews/' + row.id + '/need-info', { message: this.message }, local)
        this.asking = false
        return 'Đã gửi yêu cầu bổ sung cho khách.'
      })
    }
  }
}
</script>

<style scoped>
.tab-help { margin: 0 0 10px; color: #3D4659; font-size: 13px; }
.book-detail { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px 28px; padding: 4px 12px 8px; }
.book-detail h4 { margin: 0 0 6px; font-size: 13px; color: #1B2E6E; }
.book-detail p { margin: 0 0 8px; line-height: 1.5; }
.plain { margin: 0 0 8px; padding-left: 18px; }
.warn { margin: 4px 0 0; color: #B42318; font-weight: 600; font-size: 12px; line-height: 1.4; }
.muted { color: #3D4659; font-size: 12px; }
.mono { font-family: 'IBM Plex Mono', monospace; }
.link { padding: 0; border: 0; background: none; color: #1B2E6E; text-decoration: underline; cursor: pointer; font: inherit; }
.field { display: block; margin-bottom: 6px; font-weight: 600; }
.later-title { margin: 24px 0 6px; font-size: 15px; color: #1B2E6E; }
</style>
