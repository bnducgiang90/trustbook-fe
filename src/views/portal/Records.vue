<template>
  <main class="tb-page"><header class="tb-heading"><h1>{{ config.title }}</h1><button v-if="config.edit" class="tb-primary" @click="edit(null)">{{ config.add }}</button></header>
    <p v-if="config.note" class="tb-help">{{ config.note }}</p>
    <p v-if="error" role="alert" class="tb-notice">{{ error }} <button @click="load">Tải lại</button></p>
    <section class="tb-panel"><form class="tb-filters" @submit.prevent><label>Tìm kiếm<input v-model="search" type="search" placeholder="Tên hoặc nội dung"></label></form>
      <el-table v-loading="busy" :data="filtered" empty-text="Chưa có bản ghi"><el-table-column prop="date" :label="category==='schedules' ? 'Hạn báo cáo' : 'Ngày'" width="140" /><el-table-column prop="title" label="Tên" min-width="180" /><el-table-column prop="details.note" label="Nội dung" min-width="200" />
        <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{row}"><row-action :icon="config.edit ? 'el-icon-edit' : 'el-icon-view'" :label="config.edit ? 'Chỉnh sửa' : 'Xem'" @click="edit(row)" /></template></el-table-column>
      </el-table></section>
    <el-dialog :custom-class="config.edit ? '' : 'tb-detail-dialog'" :visible.sync="visible" :title="config.title" width="min(600px,94vw)">
      <template v-if="draft && !config.edit">
        <dl class="tb-dl">
          <dt>Tên</dt><dd>{{ draft.title }}</dd>
          <dt>Ngày</dt><dd>{{ draft.date }}</dd>
          <dt>Nội dung</dt><dd class="tb-multiline">{{ draft.details.note }}</dd>
        </dl>
        <h3 v-if="category === 'reconciliations' && draft.details.lines && draft.details.lines.length">Số tiền đối chiếu (VND)</h3>
        <div v-if="draft.details.lines" class="tb-audit"><div v-for="(entry,i) in draft.details.lines" :key="i">{{ entry }}</div></div>
      </template>
      <form v-else-if="draft" class="tb-editor" @submit.prevent="save"><label>Tên<input v-model.trim="draft.title" required maxlength="180"></label>
        <label>{{ category==='schedules' ? 'Hạn báo cáo' : 'Ngày' }}<input v-model="draft.date" required type="date"></label>
        <label>Nội dung<textarea v-model="draft.details.note" rows="5" maxlength="12000" /></label>
        <label v-if="category==='schedules'">Trạng thái<select v-model="draft.details.status"><option>Đang thực hiện</option><option>Hoàn thành</option></select></label>
        <div v-if="draft.details.lines" class="tb-audit"><div v-for="(entry,i) in draft.details.lines" :key="i">{{ entry }}</div></div>
        <div v-if="config.edit" class="tb-actions"><button type="submit" class="tb-primary" :disabled="saving">Lưu</button><button v-if="draft.version" class="tb-secondary" type="button" @click="remove">Xóa</button></div>
      </form>
    </el-dialog>
  </main>
</template>
<script>
import { readWork, saveWork, removeWork, dateToday, saveFailure } from './work'
import RowAction from '@/components/RowAction'
const configs = {
  schedules: { title: 'Lịch báo cáo của tôi', edit: true, add: 'Thêm lịch' },
  policies: { title: 'Sổ tay nguyên tắc hạch toán', edit: true, add: 'Thêm nguyên tắc', note: 'Ghi lại nguyên tắc hạch toán bạn dùng tại đơn vị này.' },
  connections: { title: 'Hồ sơ kết nối', edit: true, add: 'Thêm hồ sơ', note: 'Ghi tên nhà cung cấp và đầu mối liên hệ.' },
  imports: { title: 'Lịch sử nhận hóa đơn' },
  reconciliations: { title: 'Lịch sử đối chiếu' }
}
export default {
  components: { RowAction },
  props: { category: { type:String, required:true } },
  data() { return { rows: [], error: '', search: '', busy: true, visible: false, saving: false, draft: null } },
  computed: {
    config() { return configs[this.category] },
    filtered() { const q = this.search.trim().toLowerCase(); return this.rows.filter(r => (r.title + ' ' + (r.details.note || '')).toLowerCase().includes(q)) }
  },
  created() { this.load() },
  methods: {
    async load() { this.busy = true; this.error = ''; try { this.rows = await readWork(this.category) } catch { this.error = 'Không tải được dữ liệu.' } finally { this.busy = false } },
    edit(row) { this.draft = row ? JSON.parse(JSON.stringify(row)) : { id: crypto.randomUUID(), title: '', date: dateToday(), details: { note: '', status: 'Đang thực hiện' }, version: 0 }; this.visible = true },
    async save() {
      this.saving = true
      try { await saveWork(this.category,this.draft); this.visible = false; await this.load() } catch (e) { this.$message.error(saveFailure(e)) } finally { this.saving = false }
    },
    async remove() {
      try { await this.$confirm('Xóa bản ghi đã chọn?', 'Xác nhận') } catch { return }
      try { await removeWork(this.category,this.draft); this.visible = false; await this.load() } catch (e) { this.$message.error(saveFailure(e)) }
    }
  }
}
</script>
