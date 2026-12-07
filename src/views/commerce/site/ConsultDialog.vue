<template>
  <el-dialog :visible="visible" :title="title" width="520px" custom-class="tb-consult" append-to-body @close="close">
    <consult-form ref="form" :plan="plan" cancellable @cancel="close" @done="close" />
  </el-dialog>
</template>

<script>
import ConsultForm from './ConsultForm'
export default {
  name: 'ConsultDialog',
  components: { ConsultForm },
  props: {
    visible: { type: Boolean, default: false },
    plan: { type: String, default: '' }
  },
  computed: {
    title() { return this.plan ? 'Đặt lịch tư vấn gói ' + this.plan : 'Gửi nhu cầu tư vấn' }
  },
  watch: {
    // A sent request is cleared when the dialog opens again; a half-filled form is kept.
    visible(open) { if (open) this.$nextTick(() => { const form = this.$refs.form; if (form && form.result) form.reset() }) }
  },
  methods: {
    close() { this.$emit('update:visible', false) }
  }
}
</script>
