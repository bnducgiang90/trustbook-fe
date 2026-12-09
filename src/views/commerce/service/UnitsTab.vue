<template>
  <div class="svc-tab">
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

      <section v-if="s.details.requests && s.details.requests.length" class="svc-box">
        <h3>Yêu cầu mở sổ</h3>
        <ul class="svc-list">
          <li v-for="r in s.details.requests" :key="r.id"><strong>{{ r.name }}</strong>, MST {{ r.mst }}<span v-if="r.address">, {{ r.address }}</span>
            <span class="svc-muted">{{ { pending: 'Chờ xác minh', approved: 'Đã mở sổ', declined: 'Yêu cầu chưa được duyệt' }[r.status] }}, mã yêu cầu {{ r.id }}</span></li>
        </ul>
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
export default { name: 'UnitsTab', inject: { s: 'svc' }}
</script>

<style scoped src="./tab.css"></style>
