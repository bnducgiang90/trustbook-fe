<template>
  <el-select
    :value="value"
    filterable
    clearable
    :disabled="disabled"
    :loading="loading"
    :placeholder="placeholder"
    :filter-method="filter"
    no-match-text="Không có tài khoản phù hợp"
    :no-data-text="error || 'Chưa có tài khoản'"
    class="account-select"
    @input="$emit('input', $event || '')"
    @visible-change="open => open && (shown = accounts)"
  >
    <el-option v-for="a in shown.slice(0, 200)" :key="a.code" :label="a.code + ' ' + a.name" :value="a.code">
      <span class="account-select__code">{{ a.code }}</span> {{ a.name }}
    </el-option>
    <!-- A code saved before that is no longer in the list still shows. -->
    <el-option v-if="value && !accounts.some(a => a.code === value)" :key="'saved-' + value" :label="value" :value="value" />
  </el-select>
</template>

<script>
import request from '@/utils/request'
import { fold } from '@/views/portal/voucher-fields'

// One request per page load for every account select on the screen.
let cache = null

// Account of the unit's chart of accounts, chosen by number or by name instead of typed by hand.
export default {
  name: 'AccountSelect',
  props: {
    value: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
    placeholder: { type: String, default: 'Chọn hoặc gõ số hiệu, tên tài khoản' }
  },
  data: () => ({ accounts: [], shown: [], loading: false, error: '' }),
  async created() {
    this.loading = true
    try {
      if (!cache) {
        cache = request.get('/dm/accounts', { localErrors: true }).then(r => (r.items || []).map(a => ({
          code: String(a.sohieutk), name: a.ten_tk || '', match: fold(a.sohieutk + ' ' + (a.ten_tk || ''))
        })))
      }
      this.accounts = await cache
      this.shown = this.accounts
    } catch {
      cache = null
      this.error = 'Chưa tải được danh mục tài khoản'
    } finally {
      this.loading = false
    }
  },
  methods: {
    // Numbers match from the start (15 gives 151, 152...), words match anywhere in the name.
    filter(text) {
      const t = fold(text)
      this.shown = !t ? this.accounts : this.accounts.filter(a => /^\d/.test(t) ? a.code.startsWith(t) : a.match.includes(t))
    }
  }
}
</script>

<style scoped>
.account-select { width: 100%; }
.account-select__code { display: inline-block; min-width: 4.5em; font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
