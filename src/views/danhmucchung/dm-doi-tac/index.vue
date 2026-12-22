<template>
  <catalog-page
    class="partner-page"
    title="Đối tác"
    subtitle="Khách hàng và nhà cung cấp dùng chung một danh mục"
    add-label="Thêm đối tác"
    placeholder="Nhập tên, MST hoặc mã đối tác"
    :query.sync="searchQuery"
    :total="pagination.total"
    transfer="partners"
    copy-group="partners"
    @imported="refresh"
    @search="handleSearch"
    @add="openPanel('create', null)"
  >
    <router-link slot="actions" class="tb-secondary partner-merge-link" to="/dm-doi-tac/ghep">Ghép đối tác trùng</router-link>

    <div class="partner-bar">
      <div class="tb-tabbar" role="group" aria-label="Lọc theo vai trò">
        <button v-for="tab in tabs" :key="tab[0]" type="button" :aria-pressed="String(role === tab[0])" :data-role="tab[0] || 'all'" @click="setRole(tab[0])">{{ tab[1] }}</button>
      </div>
      <p v-if="suggestions" class="partner-suggest" role="status">
        Có {{ suggestions }} nhóm đối tác có thể trùng.
        <router-link class="tb-link" to="/dm-doi-tac/ghep">{{ mayMerge ? 'Xem và ghép' : 'Xem và so sánh' }}</router-link>
      </p>
    </div>

    <partner-form
      v-if="panel && panel.mode !== 'view'"
      ref="form"
      :key="panel.key"
      :partner="panel.partner"
      :role="role"
      @saved="saved"
      @cancel="closePanel"
      @open="openExisting"
      @reload="reopen"
    />
    <partner-card
      v-else-if="panel"
      ref="card"
      :key="panel.key"
      :partner="panel.partner"
      @edit="openPanel('edit', panel.partner)"
      @close="closePanel"
    />

    <p v-if="error" class="tb-notice" role="alert">{{ error }} <button type="button" class="tb-link" @click="fetchPartners">Tải lại</button></p>
    <el-table v-loading="loading" :data="partners" border style="width: 100%" :empty-text="loading ? 'Đang tải' : 'Chưa có đối tác'">
      <el-table-column align="center" label="Thao tác" width="120">
        <template slot-scope="{ row }">
          <catalog-row-actions
            :active="row.trang_thai === 1"
            @detail="openPanel('view', row)"
            @edit="openPanel('edit', row)"
            @change-status="changeStatus(row)"
          />
        </template>
      </el-table-column>
      <el-table-column prop="id" label="Mã" width="110" />
      <el-table-column prop="mst_kh_ncc" label="MST" width="130" />
      <el-table-column prop="ten_congty" label="Tên đối tác" min-width="220" />
      <el-table-column label="Vai trò" width="150">
        <template slot-scope="{ row }">{{ roleText(row.khach_hang, row.nha_cungcap) }}</template>
      </el-table-column>
      <el-table-column label="Dư đầu phải thu (VND)">
        <el-table-column label="Nợ" width="120" align="right"><template slot-scope="{ row }">{{ money(row.du_no) }}</template></el-table-column>
        <el-table-column label="Có" width="120" align="right"><template slot-scope="{ row }">{{ money(row.du_co) }}</template></el-table-column>
      </el-table-column>
      <el-table-column label="Dư đầu phải trả (VND)">
        <el-table-column label="Nợ" width="120" align="right"><template slot-scope="{ row }">{{ money(row.du_no_ncc) }}</template></el-table-column>
        <el-table-column label="Có" width="120" align="right"><template slot-scope="{ row }">{{ money(row.du_co_ncc) }}</template></el-table-column>
      </el-table-column>
      <el-table-column prop="dia_chi" label="Địa chỉ" min-width="180" />
      <el-table-column prop="dien_thoai" label="Điện thoại" width="130" />
      <el-table-column label="Trạng thái" width="120" align="center">
        <template slot-scope="{ row }">
          <span :class="['catalog-state', { 'catalog-state--off': row.trang_thai !== 1 }]">{{ row.trang_thai === 1 ? 'Đang dùng' : 'Ngừng dùng' }}</span>
        </template>
      </el-table-column>
    </el-table>
    <table-pager :page="pagination.page" :page-size="pagination.pageSize" :total="pagination.total" @change="handlePageChange" />
  </catalog-page>
</template>

<script>
import request from '@/utils/request'
import { formatVndAmount } from '@/utils/amount'
import TablePager from '@/components/TablePager'
import CatalogPage from '@/components/CatalogPage'
import CatalogRowActions from '@/components/CatalogRowActions'
import { registerWorkGuard, releaseWorkGuard } from '@/views/portal/voucher-session'
import PartnerForm from './PartnerForm'
import PartnerCard from './PartnerCard'
import { TABLE, ROLES, api, errorText, findPartner, roleText, searchPartners } from './partner'

export default {
  name: 'PartnerCatalog',
  components: { CatalogPage, CatalogRowActions, TablePager, PartnerForm, PartnerCard },
  data() {
    return {
      tabs: [['', 'Tất cả'], ['customer', 'Khách hàng'], ['supplier', 'Nhà cung cấp']],
      searchQuery: String(this.$route.query.search || ''),
      requestSeq: 0,
      partners: [],
      loading: false,
      error: '',
      pagination: { page: 1, pageSize: 10, total: 0 },
      panel: null,
      panelSeq: 0,
      suggestions: 0,
      mayMerge: false
    }
  },
  computed: {
    role() { return ROLES.includes(this.$route.query.role) ? this.$route.query.role : '' }
  },
  watch: {
    role() { this.handleSearch() }
  },
  created() {
    registerWorkGuard(this.mayLeave)
    this.refresh()
  },
  beforeDestroy() {
    releaseWorkGuard(this.mayLeave)
    this.requestSeq++
  },
  async beforeRouteLeave(to, from, next) {
    next(await this.mayLeave())
  },
  methods: {
    roleText,
    money(value) { return value === null || value === undefined ? '' : formatVndAmount(value) },
    refresh() {
      this.loadSuggestions()
      return this.fetchPartners()
    },
    async fetchPartners() {
      const seq = ++this.requestSeq
      this.loading = true
      this.error = ''
      try {
        const { items, total } = await searchPartners({
          role: this.role, keyword: (this.searchQuery || '').trim(), page: this.pagination.page, pageSize: this.pagination.pageSize
        })
        if (seq !== this.requestSeq) return
        if (this.pagination.page > 1 && items.length === 0 && total === 0) {
          this.pagination.page = 1
          return this.fetchPartners()
        }
        this.partners = items
        this.pagination.total = total
      } catch (e) {
        if (seq !== this.requestSeq) return
        this.partners = []
        this.pagination.total = 0
        this.error = errorText(e, 'Không tải được danh mục đối tác.')
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    // The hint is extra: when it cannot be read the list works without it.
    async loadSuggestions() {
      try {
        const data = await request.get(api('/portal/partner-merges'), { params: { tab: 'suggested', page: 1, size: 1 }, localErrors: true, background: true, timeout: 30000 })
        this.suggestions = Number(data.total) || 0
        this.mayMerge = data.may_merge === true
      } catch (e) { this.suggestions = 0 }
    },
    handleSearch() {
      this.pagination.page = 1
      return this.fetchPartners()
    },
    handlePageChange(page) {
      this.pagination.page = page
      this.fetchPartners()
    },
    setRole(role) {
      if (role !== this.role) this.$router.replace({ path: this.$route.path, query: role ? { role } : {}})
    },
    async mayLeave() {
      if (!this.$refs.form || !this.$refs.form.dirty) return true
      try {
        await this.$confirm('Thông tin đối tác chưa lưu. Bỏ phần vừa nhập?', 'Chưa lưu', { confirmButtonText: 'Bỏ thay đổi', cancelButtonText: 'Nhập tiếp', type: 'warning' })
        return true
      } catch (e) { return false }
    },
    async openPanel(mode, partner) {
      const trigger = document.activeElement
      if (!(await this.mayLeave())) return
      if (!this.panel) this.trigger = trigger
      this.showPanel(mode, partner)
    },
    showPanel(mode, partner) {
      this.panel = { mode, partner, key: ++this.panelSeq }
      this.$nextTick(() => {
        const child = this.$refs.form || this.$refs.card
        if (!child || !child.$el || !child.$el.querySelector) return
        const first = child.$el.querySelector('input:not([disabled]), h2[tabindex]')
        if (first) first.focus()
        if (child.$el.scrollIntoView) child.$el.scrollIntoView({ block: 'nearest' })
      })
    },
    async closePanel() {
      if (!(await this.mayLeave())) return
      this.dismiss()
    },
    dismiss() {
      this.panel = null
      this.$nextTick(() => {
        const back = this.trigger && document.contains(this.trigger) ? this.trigger : this.$el.querySelector && this.$el.querySelector('.catalog-page__add')
        if (back && back.focus) back.focus()
      })
    },
    saved(name) {
      const adding = !this.panel.partner
      this.dismiss()
      this.$message.success((adding ? 'Đã thêm đối tác ' : 'Đã lưu đối tác ') + name)
      this.refresh()
    },
    async load(id) {
      try {
        const partner = await findPartner(id)
        if (!partner) this.$message.error('Không tìm thấy đối tác ' + id + '.')
        return partner
      } catch (e) {
        this.$message.error(errorText(e, 'Chưa mở được đối tác ' + id + '.'))
        return null
      }
    },
    // From the list of partners with the same tax code.
    async openExisting(id) {
      const partner = await this.load(id)
      if (partner) await this.openPanel('edit', partner)
    },
    // The person asked to drop what was typed and read the card again.
    async reopen(id) {
      const partner = await this.load(id)
      if (partner) this.showPanel('edit', partner)
      this.fetchPartners()
    },
    async changeStatus(row) {
      const active = row.trang_thai === 1
      const verb = active ? 'Ngừng dùng' : 'Dùng lại'
      try {
        await this.$confirm(
          verb + ' đối tác "' + row.ten_congty + '" (mã ' + row.id + ')?' + (active ? ' Phiếu và báo cáo cũ giữ nguyên.' : ''),
          verb + ' đối tác',
          { confirmButtonText: verb, cancelButtonText: 'Hủy', type: 'warning' }
        )
      } catch (e) { return }
      try {
        await request.post(api('/dm/update-status'), { table_code: TABLE, id: row.id, trang_thai: active ? 0 : 1 }, { localErrors: true })
        this.$message.success((active ? 'Đã ngừng dùng ' : 'Đã dùng lại ') + row.ten_congty)
      } catch (e) {
        this.$message.error(errorText(e, 'Chưa đổi được trạng thái đối tác.'))
      }
      this.refresh()
    }
  }
}
</script>

<style scoped>
.partner-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 20px; border-bottom: 1px solid var(--tb-line); }
.partner-suggest { margin: 0; color: var(--tb-ink); border-left: 3px solid var(--tb-seal); padding-left: 10px; }
.partner-merge-link { text-decoration: none; }
/* The shared status colours of catalog screens are too dark on the dark surface. */
.partner-page ::v-deep .catalog-state { color: var(--tb-ok); }
.partner-page ::v-deep .catalog-state--off { color: var(--tb-debit); }
</style>
