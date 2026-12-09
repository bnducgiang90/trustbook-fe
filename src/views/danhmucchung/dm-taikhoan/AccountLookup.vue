<template>
  <main class="catalog">
    <header>
      <div>
        <h1>Danh mục tài khoản</h1>
        <p v-if="mst"><strong class="tb-mst"><span class="tb-mst__label">Mã số thuế</span> {{ mst }}</strong></p>
      </div>
      <div class="tb-actions">
        <catalog-transfer catalog="accounts" copy-group="accounts" :can-import="canEdit" @done="load" />
        <template-accounts v-if="!empty" @done="load" />
        <template v-if="canEdit"><el-button type="primary" icon="el-icon-plus" @click="creating=true">Thêm tài khoản</el-button>
          <router-link class="tb-secondary" to="/dm-tai-khoan/quan-ly"><i class="el-icon-setting" /> Quản lý tài khoản</router-link></template></div>
    </header>
    <section v-if="empty" class="sheet seed" data-testid="catalog-seed">
      <h2>Sổ chưa có hệ thống tài khoản</h2>
      <template v-if="onboarding && onboarding.canSeed">
        <p>Nạp hệ thống tài khoản theo Thông tư 99/2025/TT-BTC, danh mục ngoại tệ và kho hàng mặc định. Sau khi nạp, bạn sửa tên, thêm tài khoản chi tiết hoặc ngừng dùng từng tài khoản như bình thường.</p>
        <el-button type="primary" :loading="seeding" data-testid="catalog-seed-button" @click="seed">Nạp danh mục mẫu</el-button>
      </template>
      <p v-else>Quản trị đơn vị nạp danh mục mẫu cho sổ này. Nhờ quản trị đơn vị vào màn Danh mục tài khoản và bấm Nạp danh mục mẫu.</p>
    </section>
    <section v-loading="loading" class="sheet" aria-label="Tra cứu tài khoản">
      <p v-if="openingCheck" class="tb-source">{{openingCheck}}</p>
      <div class="toolbar">
        <el-input v-model="query" clearable prefix-icon="el-icon-search" aria-label="Tìm tài khoản" placeholder="Tìm theo số hiệu hoặc tên tài khoản" />
        <el-switch v-model="tree" active-text="Cây tài khoản" @change="page=1" />
        <span v-if="!loading && !error">{{ matches.length }} tài khoản</span>
      </div>
      <div v-if="error" role="alert" class="notice">
        Không tải được danh mục tài khoản. <el-button type="text" @click="load">Thử lại</el-button>
      </div>
      <template v-else>
        <el-table border :data="pageRows" :empty-text="loading ? 'Đang tải…' : 'Không tìm thấy tài khoản'" row-key="sohieutk">
          <el-table-column prop="sohieutk" label="Số hiệu" width="110">
            <template slot-scope="{ row }"><button class="link number" :style="tree ? {marginLeft: Math.min(depths.get(row.sohieutk)||0,5)*9+'px'} : null" @click="open(row)">{{ row.sohieutk }}</button></template>
          </el-table-column>
          <el-table-column prop="ten_tk" label="Tên tài khoản" min-width="220" />
          <el-table-column label="Dư Nợ đầu kỳ (VND)" width="145" align="right">
            <template slot-scope="{ row }">{{ money(row.du_no_dau_ky) }}</template>
          </el-table-column>
          <el-table-column label="Dư Có đầu kỳ (VND)" width="145" align="right">
            <template slot-scope="{ row }">{{ money(row.du_co_dau_ky) }}</template>
          </el-table-column>
          <el-table-column label="Tài khoản cha" width="130">
            <template slot-scope="{ row }">
              <button v-if="byCode.has(row.sohieutk_cha)" class="link" @click="open(byCode.get(row.sohieutk_cha))">{{ row.sohieutk_cha }}</button>
              <span v-else>{{ row.sohieutk_cha || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="Trạng thái" width="145">
            <template slot-scope="{ row }"><status-text :text="status(row.trang_thai)" /></template>
          </el-table-column>
        </el-table>
        <table-pager v-if="matches.length > pageSize" :page="page" :page-size="pageSize" :total="matches.length" @change="page = $event" />
      </template>
    </section>
    <el-dialog custom-class="tb-detail-dialog" :visible.sync="visible" :title="selected ? selected.sohieutk + ' · ' + selected.ten_tk : ''" width="min(760px, 94vw)" @close="close">
      <article v-if="selected" class="detail">
        <p>{{ status(selected.trang_thai) }} · <strong class="tb-mst">MST {{ mst }}</strong></p>
        <h3>Quan hệ tài khoản</h3>
        <dl class="tb-dl">
          <dt>Tài khoản cha</dt><dd>
            <button v-if="parentAccount" class="link" @click="open(parentAccount)">{{ parentAccount.sohieutk }} · {{ parentAccount.ten_tk }}</button>
            <span v-else>{{ selected.sohieutk_cha || 'Không có' }}</span>
          </dd>
          <dt>Tài khoản con</dt><dd>
            <button v-for="child in children" :key="child.sohieutk" class="link child" @click="open(child)">{{ child.sohieutk }} · {{ child.ten_tk }}</button>
            <span v-if="!children.length">Không có</span>
          </dd>
        </dl>
        <h3>Số dư đầu kỳ theo danh mục</h3>
        <dl class="tb-dl"><dt>Dư Nợ (VND)</dt><dd>{{ money(selected.du_no_dau_ky) }}</dd><dt>Dư Có (VND)</dt><dd>{{ money(selected.du_co_dau_ky) }}</dd></dl>
        <router-link class="link" :to="{ path: '/portal/ledger', query: { ref: selected.sohieutk } }">Mở sổ tài khoản {{ selected.sohieutk }}</router-link>
        <h3>Chi tiết theo đối tượng</h3>
        <div v-if="detailError" role="alert">Không tải được chi tiết. <el-button type="text" @click="open(selected)">Thử lại</el-button></div>
        <el-table v-else border v-loading="detailLoading" :data="details" max-height="300" :empty-text="detailLoading ? 'Đang tải…' : 'Chưa có đối tượng chi tiết'">
          <el-table-column prop="ma_chitiet" label="Mã" width="90" />
          <el-table-column prop="ten_chitiet" label="Đối tượng" min-width="150" />
          <el-table-column label="Dư Nợ (VND)" align="right"><template slot-scope="{ row }">{{ money(row.du_no_dau_ky) }}</template></el-table-column>
          <el-table-column label="Dư Có (VND)" align="right"><template slot-scope="{ row }">{{ money(row.du_co_dau_ky) }}</template></el-table-column>
        </el-table>
      </article>
    </el-dialog>
    <account-form v-if="canEdit" :visible="creating" @success="load" @close="creating=false" />
  </main>
</template>

<script>
import TablePager from '@/components/TablePager'
import request from '@/utils/request'
import Big from 'big.js'
import { delegatedUnit } from '@/utils/work-unit'
import AccountForm from './components/AccountForm'
import TemplateAccounts from './TemplateAccounts'
import CatalogTransfer from '@/components/CatalogTransfer'
import StatusText from '@/components/StatusText'

function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim()
}

export default {
  name: 'AccountLookup',
  components: { StatusText, TablePager, AccountForm, TemplateAccounts, CatalogTransfer },
  data() {
    return {
      mst: '', accounts: [], query: '', page: 1, pageSize: 20, tree:false, creating:false,
      loading: true, error: false, visible: false, selected: null,
      details: [], detailLoading: false, detailError: false, detailRequest: 0, onboarding: null, seeding: false
    }
  },
  computed: {
    delegated() { return delegatedUnit() },
    // Spec P6: the chart of accounts is edited by the unit's manager; a unit with no manager yet keeps the old behavior.
    canEdit() { return this.onboarding ? this.onboarding.manager : !this.delegated },
    empty() { return !this.loading && !this.error && !this.accounts.length },
    byCode() { return new Map(this.accounts.map(account => [account.sohieutk, account])) },
    hierarchy() {
      const branches=new Map()
      const roots=[]
      for (const a of this.accounts) {
        if (!this.byCode.has(a.sohieutk_cha)) roots.push(a)
        else {
          if (!branches.has(a.sohieutk_cha)) branches.set(a.sohieutk_cha,[])
          branches.get(a.sohieutk_cha).push(a)
        }
      }
      const depths=new Map()
      const ordered=[]
      const visit=(root) => {
        const stack=[[root,0]]
        while(stack.length) {
          const [a,depth]=stack.pop()
          if(depths.has(a.sohieutk)) continue
          depths.set(a.sohieutk,depth)
          ordered.push(a)
          const children=branches.get(a.sohieutk)||[]
          for(let i=children.length-1;i>=0;i--) stack.push([children[i],depth+1])
        }
      }
      roots.forEach(visit)
      this.accounts.forEach(visit)
      return {depths,ordered,branches}
    },
    depths() {return this.hierarchy.depths},
    openingCheck() {
      if(this.error || this.loading || !this.accounts.length) return ''
      const leaves=this.accounts.filter(a=>!this.hierarchy.branches.has(a.sohieutk))
      if (!leaves.length || leaves.some(a=>a.du_no_dau_ky==null && a.du_co_dau_ky==null)) return 'Chưa đủ số dư đầu kỳ của các tài khoản chi tiết để kiểm tra cân đối.'
      const diff=leaves.reduce((sum,a)=>sum.plus(a.du_no_dau_ky||0).minus(a.du_co_dau_ky||0),Big(0))
      return diff.eq(0) ? 'Số dư đầu kỳ cân đối trên các tài khoản cuối cấp.' : 'Chênh lệch dư Nợ trừ Có đầu kỳ trên các tài khoản cuối cấp · '+this.money(diff.toFixed())+' VND'
    },
    matches() {
      const term = normalize(this.query)
      const rows=this.tree ? this.hierarchy.ordered : this.accounts
      return rows.filter(row => normalize(row.sohieutk).includes(term) || normalize(row.ten_tk).includes(term))
    },
    pageRows() { return this.matches.slice((this.page - 1) * this.pageSize, this.page * this.pageSize) },
    parentAccount() { return this.selected && this.byCode.get(this.selected.sohieutk_cha) },
    children() { return this.selected ? this.accounts.filter(row => row.sohieutk_cha === this.selected.sohieutk) : [] }
  },
  watch: {
    query() { this.page = 1 }
  },
  created() { this.load(); this.loadOnboarding() },
  methods: {
    async loadOnboarding() {
      try { this.onboarding = await request.get('/portal/onboarding', { localErrors: true }) } catch (e) { this.onboarding = null }
    },
    async seed() {
      this.seeding = true
      try {
        const r = await request.post('/portal/onboarding/seed-catalog', {}, { localErrors: true, timeout: 60000 })
        this.onboarding = r
        this.$message.success('Đã nạp ' + r.added + ' tài khoản mẫu.')
        await this.load()
      } catch (e) {
        this.$message.error((e.response && e.response.data && e.response.data.message) || 'Chưa nạp được danh mục mẫu.')
      } finally { this.seeding = false }
    },
    async load() {
      this.loading = true
      this.error = false
      try {
        const data = await request.get('/dm/accounts', { localErrors: true })
        this.accounts = data.items
        this.mst = data.mst
      } catch {
        this.error = true
      } finally {
        this.loading = false
      }
    },
    async open(row) {
      const id = ++this.detailRequest
      this.selected = row
      this.visible = true
      this.details = []
      this.detailError = false
      this.detailLoading = true
      try {
        const rows = await request.get('/dm/accounts/details', { params: { code: row.sohieutk }, localErrors: true })
        if (id === this.detailRequest) this.details = rows
      } catch {
        if (id === this.detailRequest) this.detailError = true
      } finally {
        if (id === this.detailRequest) this.detailLoading = false
      }
    },
    close() { this.detailRequest++ },
    status(value) {
      if (value === 1) return 'Hoạt động'
      if (value === 0) return 'Ngừng sử dụng'
      return 'Chưa xác định'
    },
    money(value) {
      if (value == null) return '-'
      const [whole, fraction = ''] = String(value).split('.')
      const decimal = fraction.replace(/0+$/, '')
      return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimal ? ',' + decimal : '')
    }
  }
}
</script>

<style scoped>
.catalog { padding: clamp(16px, 3vw, 42px); background: var(--tb-canvas); min-height: calc(100vh - 88px); color: var(--tb-ink); }
header, .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
header { margin-bottom: 24px; }
h1 { font-size: 28px; margin: 0; }
header p, .detail p { color: var(--tb-muted); margin: 8px 0; }

.sheet { background: var(--tb-surface); border: 1px solid var(--tb-line); border-radius: 9px; overflow: hidden; }
.seed { margin-bottom: 16px; padding: 20px 22px; border-left: 3px solid var(--tb-seal, #EF5A24); }
.seed h2 { margin: 0 0 8px; font-size: 17px; }
.seed p { margin: 0 0 14px; max-width: 70ch; line-height: 1.6; }
.toolbar, .notice { padding: 18px; }
.toolbar .el-input { width: min(100%, 380px); }
.toolbar > span { font-size: 14px; color: var(--tb-muted); }
.link { border: 0; background: none; cursor: pointer; color: var(--tb-link); padding: 3px; text-align: left; }
.link:hover { text-decoration: underline; }
.number { font-variant-numeric: tabular-nums; font-weight: 700; }
.detail h3 { margin: 20px 0 10px; color: var(--tb-ink); }
.child { display: block; }
</style>
