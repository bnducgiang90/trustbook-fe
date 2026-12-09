<template>
  <div class="svc-tab">
    <section v-if="requests.length" class="svc-box">
      <h3>Yêu cầu mở sổ</h3>
      <ul class="svc-list">
        <li v-for="r in requests" :key="r.id"><strong>{{ r.name }}</strong>, MST {{ r.mst }}<span v-if="r.address">, {{ r.address }}</span>
          <span class="svc-muted">{{ states[r.status] || r.status }}, mã yêu cầu {{ r.id }}<template v-if="r.transfer_code">, đơn {{ r.transfer_code }}</template></span>
          <div v-if="r.status === 'need_info'" class="svc-ask">
            <p><strong>TrustBook cần bổ sung:</strong> {{ r.info_request }}</p>
            <form v-if="s.space.role === 'owner'" class="svc-form" @submit.prevent="reply(r)">
              <label>Nội dung bổ sung<textarea v-model.trim="answers[r.id]" rows="3" maxlength="2000" required /></label>
              <div class="svc-row">
                <label class="svc-file">Chọn tệp<input type="file" accept=".pdf,.jpg,.jpeg,.png" :disabled="s.busy || r.files.length >= 3" @change="attach(r, $event)"></label>
                <span class="svc-muted">{{ r.files.length ? r.files.length + ' tệp đã gửi, tối đa 3 tệp, mỗi tệp không quá 5 MB' : 'Chưa chọn tệp. Tối đa 3 tệp PDF hoặc ảnh, mỗi tệp không quá 5 MB.' }}</span>
              </div>
              <button class="svc-btn" :disabled="s.busy || !answers[r.id]">Gửi bổ sung</button>
            </form>
          </div>
          <p v-else-if="r.info_reply" class="svc-muted">Đã bổ sung: {{ r.info_reply }}</p>
          <ul v-if="r.files.length" class="svc-files"><li v-for="f in r.files" :key="f.id">{{ f.name }}</li></ul>
        </li>
      </ul>
    </section>
    <p v-if="!s.space.plan" class="svc-tab__empty">Đơn vị kế toán được mở sau khi gói có hiệu lực.</p>
    <template v-else>
      <section class="svc-box">
        <h3>Sổ kế toán của bạn</h3>
        <p v-if="s.space.plan === 'Pro'">Tổng số phiếu mua đã ghi sổ tại {{ s.details.units.length }} đơn vị hiển thị: {{ s.postedCount }}</p>
        <dl v-if="s.space.plan === 'Pro' && s.details.units.length" class="svc-dl">
          <template v-for="u in s.details.units">
            <dt :key="'n' + u.mst">{{ u.name }}</dt>
            <dd :key="'d' + u.mst">{{ s.structures[u.structure] || 'Doanh nghiệp' }}<span v-if="u.parent_mst">, cấp trên {{ u.parent_mst }}</span>, {{ u.posted }} phiếu mua hàng đã ghi sổ</dd>
          </template>
        </dl>
        <div class="svc-units">
          <button v-for="u in s.details.units.filter(x => s.books.some(b => b.mst === x.mst))" :key="u.mst" type="button" class="svc-btn" @click="s.openBook(u)">Vào sổ {{ u.name }}{{ u.read_only ? ' (chỉ đọc)' : '' }}</button>
          <router-link v-for="u in s.details.units.filter(x => x.mode !== 'household')" :key="'buy-' + u.mst" :to="{ path: '/mua-hang/nhap-kho', query: { mst: u.mst }}">{{ u.name }}: Mua hàng và công nợ</router-link>
          <button v-for="u in s.details.units.filter(x => s.books.some(b => b.mst === x.mst && b.role === 'manager'))" :key="'export-' + u.mst" type="button" class="svc-btn svc-btn--ghost" :disabled="s.busy" @click="s.exportBook(u)">Xuất dữ liệu {{ u.name }}</button>
        </div>
        <p v-if="!s.details.units.length" class="svc-tab__empty">Chưa có đơn vị nào gắn vào gói.</p>
      </section>

      <details v-if="s.space.role === 'owner' && !s.expired && s.details.units.length < s.space.unit_limit" id="svc-new-book" class="svc-box"><summary>Mở sổ cho đơn vị mới</summary>
        <form class="svc-form" @submit.prevent="s.applyBook">
          <label>Tên đơn vị mới<input v-model.trim="s.newBook.name" required maxlength="150"></label>
          <label>MST đơn vị mới<input v-model.trim="s.newBook.mst" required pattern="[0-9]{10}(-?[0-9]{3})?"></label>
          <button type="button" class="svc-btn svc-btn--ghost" :disabled="s.busy || !s.newBook.mst" @click="s.lookup(true)">Tra cứu MST đơn vị</button><span role="status">{{ s.unitLookup }}</span>
          <label>Địa chỉ đơn vị<input v-model.trim="s.newBook.address" maxlength="300"></label>
          <label>Email đơn vị<input v-model.trim="s.newBook.email" type="email" required></label>
          <label>Ngày bắt đầu hạch toán<input v-model="s.newBook.opened" type="date" required></label>
          <label>Loại hình đơn vị mới<select v-model="s.mode"><option v-for="m in s.modes" :key="m.mode" :value="m.mode">{{ m.audience }}</option></select></label>
          <label class="svc-check"><input v-model="s.newBook.authorized" required type="checkbox"> Tôi có quyền đại diện hoặc được khách hàng ủy quyền mở sổ.</label>
          <div class="svc-row">
            <button type="button" class="svc-btn svc-btn--ghost" :disabled="s.busy" @click="s.saveSetup">Lưu để tiếp tục sau</button>
            <span v-if="s.draftVersion" role="status">Đã lưu bản nháp thiết lập, phiên bản {{ s.draftVersion }}</span>
            <button class="svc-btn" :disabled="s.busy">Gửi yêu cầu xác minh và mở sổ</button>
          </div>
        </form>
      </details>

      <details v-if="s.managedBooks.length && !s.expired" class="svc-box"><summary>Phân công và kỳ kế toán</summary>
        <form class="svc-form" @submit.prevent="s.assignBook">
          <label>Đơn vị quản trị<select v-model="s.taskUnit" required><option v-for="u in s.managedBooks" :key="u.mst" :value="u.mst">{{ u.name }}</option></select></label>
          <label>Kỳ làm việc<input v-model="s.taskMonth" type="month" required></label>
          <template v-if="s.taskUnit && s.details.units.find(u => u.mst === s.taskUnit && u.mode !== 'household')">
            <label>Email thành viên đơn vị<input v-model.trim="s.taskEmail" type="email"></label>
            <label class="svc-check"><input v-model="s.reviewer" type="checkbox"> Được duyệt và ghi sổ chứng từ của người khác</label>
            <button class="svc-btn" :disabled="s.busy">Lưu phân công</button></template>
          <div class="svc-row"><button type="button" class="svc-btn svc-btn--ghost" :disabled="s.busy || !s.taskUnit || !s.taskMonth" @click="s.lockPeriod(true)">Khóa kỳ</button>
            <button type="button" class="svc-btn svc-btn--ghost" :disabled="s.busy || !s.taskUnit || !s.taskMonth" @click="s.lockPeriod(false)">Mở kỳ</button></div>
        </form>
      </details>

      <section v-if="s.space.role === 'owner' && !s.expired && s.details.units.length < s.space.unit_limit" class="svc-box">
        <h3>Gắn đơn vị đang quản trị vào gói</h3>
        <form class="svc-form" @submit.prevent="s.setup">
          <router-link to="/portal/units">Quản lý hoặc tạo đơn vị kế toán</router-link>
          <label>Đơn vị đang quản trị<select v-model="s.mst" required><option disabled value="">Chọn đơn vị</option><option v-for="b in s.books.filter(b => b.role === 'manager')" :key="b.mst" :value="b.mst">{{ b.name }}, {{ b.mst }}</option></select></label>
          <label>Ngày mở sổ<input v-model="s.opened" required type="date"></label>
          <template v-if="s.space.plan === 'Pro'"><label>Cấu trúc tổ chức<select v-model="s.structure"><option v-for="(label, key) in s.structures" :key="key" :value="key">{{ label }}</option></select></label>
            <label v-if="['subsidiary', 'branch'].includes(s.structure)">Đơn vị cấp trên<select v-model="s.parent" required><option v-for="u in s.details.units.filter(u => u.structure !== 'branch')" :key="u.mst" :value="u.mst">{{ u.name }}</option></select></label></template>
          <label>Loại hình<select v-model="s.mode"><option v-for="m in s.modes" :key="m.mode" :value="m.mode">{{ m.audience }}</option></select></label>
          <label v-if="s.space.plan === 'Partner'" class="svc-check"><input v-model="s.authority" type="checkbox" required> Đại lý được khách hàng ủy quyền</label>
          <button class="svc-btn" :disabled="s.busy">Gắn đơn vị vào gói</button>
        </form>
      </section>
    </template>
  </div>
</template>

<script>
// Unit blocks moved from the single-column page; labels stay the same for the browser scenarios.
// Spec P5: book requests show before the plan is active, with the request for more papers and the reply.
export const STATES = { awaiting_payment: 'Chờ thanh toán đơn hàng', pending: 'Chờ xác minh', in_review: 'Đang xác minh', need_info: 'Cần bổ sung thông tin',
  approved: 'Đã mở sổ', declined: 'Yêu cầu chưa được duyệt' }

export default {
  name: 'UnitsTab',
  inject: { s: 'svc' },
  data: () => ({ answers: {}, states: STATES }),
  computed: {
    requests() {
      return ((this.s.details && this.s.details.requests) || []).map(r => ({ ...r, files: typeof r.files === 'string' ? JSON.parse(r.files) : (r.files || []) }))
    }
  },
  methods: {
    async reply(r) { await this.s.replyBook(r, this.answers[r.id]); if (!this.s.error) this.$set(this.answers, r.id, '') },
    attach(r, e) { const file = e.target.files[0]; e.target.value = ''; if (file) this.s.attachBook(r, file) }
  }
}
</script>

<style scoped src="./tab.css"></style>
<style scoped>
.svc-ask { margin: 10px 0 4px; padding: 12px 14px; border: 1px solid var(--tb-line); border-left: 3px solid var(--tb-seal); background: #fff; }
.svc-ask p { margin: 0 0 8px; line-height: 1.55; }
.svc-file { display: inline-flex; align-items: center; min-height: 36px; padding: 6px 14px; border: 1px solid var(--tb-brand); border-radius: var(--tb-radius); color: var(--tb-brand); font-weight: 600; cursor: pointer; }
.svc-file input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.svc-files { margin: 6px 0 0; padding-left: 18px; font-size: 13.5px; }
.svc-list .svc-files li { padding: 2px 0; border: 0; }
</style>
