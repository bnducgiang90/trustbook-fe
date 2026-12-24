<template>
  <div>
    <p v-if="figures && figures.editable === false" class="tb-help" data-testid="first-year-note">
      {{ lockText }}
      <router-link v-if="!isEdit" to="/nhap/tangtaisan" class="tb-link" @click.native="$emit('leave')">Lập chứng từ Tăng tài sản</router-link>
    </p>
    <el-alert
      v-if="lateCard"
      data-testid="opening-date-warning"
      type="warning"
      :closable="false"
      :title="warningText"
      show-icon
      style="margin-bottom: 18px"
    />
  </div>
</template>

<script>
import { datedAfterStart } from './asset-numbers'

// The sentence above the four opening figures of an asset card.
export default {
  name: 'OpeningFiguresNote',
  props: {
    figures: { type: Object, default: null },
    isEdit: { type: Boolean, default: false },
    form: { type: Object, required: true }
  },
  computed: {
    lockText() {
      if (!this.isEdit) return 'Tài sản mua mới thì ghi bằng chứng từ Tăng tài sản.'
      const year = this.figures.firstYear
      return year
        ? 'Số đầu kỳ chỉ sửa được ở năm đầu ghi sổ ' + year + ', khi năm đó chưa khóa.'
        : 'Đơn vị chưa có năm làm việc nên chưa sửa được số đầu kỳ.'
    },
    lateCard() {
      return datedAfterStart(this.figures, this.form)
    },
    warningText() {
      const start = this.figures.startDate.split('-').reverse().join('/')
      return 'Ngày lập thẻ sau ngày bắt đầu ghi sổ ' + start + '. Tài sản mua sau đó thì ghi bằng chứng từ Tăng tài sản, không nhập số đầu kỳ.'
    }
  }
}
</script>
