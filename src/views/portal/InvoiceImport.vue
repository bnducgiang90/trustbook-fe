<template>
  <main class="tb-page"><header class="tb-heading"><h1>Nhận hóa đơn điện tử</h1><router-link class="tb-secondary" to="/portal/inbox">Hộp thư hóa đơn</router-link></header>
    <form class="tb-panel tb-form" @submit.prevent="run"><label>Tệp hóa đơn XML<input ref="files" type="file" accept=".xml,text/xml,application/xml" multiple required :disabled="busy"></label>
      <button class="tb-primary" :disabled="busy || !mst">{{ busy ? 'Đang tiếp nhận…' : 'Nhận hóa đơn' }}</button></form>
    <p class="tb-help">Hóa đơn được lưu trong hộp thư theo MST. Số liệu hạch toán và bảng kê thuế lấy từ chứng từ kế toán.</p>
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <section v-if="results.length" class="tb-panel"><div v-for="(row,i) in results" :key="i" class="tb-listrow">{{ row }}</div></section>
    <router-link class="tb-link" to="/portal/imports">Lịch sử nhận hóa đơn</router-link>
  </main>
</template>
<script>
import request from '@/utils/request'
import { invoiceFromXml } from './invoice-xml'
import { dateToday, saveWork } from './work'
export default {
  data() { return { mst: '', results: [], busy: false, error: '' } },
  async created() { try { this.mst = (await request.get('/portal/units')).mst } catch { this.error = 'Không tải được đơn vị hiện tại.' } },
  methods: {
    async run() {
      this.error = ''; this.busy = true; this.results = []
      let count = 0
      try {
        for (const file of this.$refs.files.files) {
          try {
            if (file.size > 5000000) throw new Error('Tệp vượt quá 5 MB.')
            const invoice = invoiceFromXml(await file.text(),this.mst)
            const result = await request.post('/portal/inbox/import',invoice,{localErrors:true})
            if (result.created) count++
            this.results.push(file.name + ' · ' + (result.created ? 'Đã nhận' : 'Đã có trong hộp thư'))
          } catch (e) { this.results.push(file.name + ' · ' + (e.response ? (e.response.data.message || 'Tệp chưa được tiếp nhận. Kiểm tra nội dung hóa đơn.') : e.message)) }
        }
        await saveWork('imports',{ id: crypto.randomUUID(), date: dateToday(), title: 'Nhận hóa đơn XML', version: 0,
          details: { note: count + ' hóa đơn mới / ' + this.results.length + ' tệp', lines: this.results } })
      } catch { this.error = 'Đã xử lý tệp nhưng chưa lưu được lịch sử lần nhận.' } finally { this.busy = false }
    }
  }
}
</script>
