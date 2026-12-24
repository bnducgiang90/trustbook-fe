<template>
  <section v-if="s.noUnit && s.books.length" class="svc-steps"><h2>Chọn đơn vị để bắt đầu</h2>
    <p>Bạn đã được cấp quyền vào {{ s.books.length }} đơn vị kế toán. Chọn một đơn vị để mở sổ và dùng các chức năng kế toán.</p>
    <router-link to="/portal/units" class="svc-steps__go">Đến Đơn vị kế toán</router-link>
  </section>
  <section v-else-if="s.noUnit && s.loaded" class="svc-steps" aria-labelledby="steps-title"><h2 id="steps-title">Các bước để bắt đầu ghi sổ</h2>
    <p class="svc-steps__hint">Tài khoản chưa có đơn vị kế toán, nên các chức năng kế toán chưa mở. Làm lần lượt các bước sau.</p>
    <ol>
      <li v-for="(step, i) in s.steps" :key="step.key" :class="{ 'is-done': step.done, 'is-now': i === s.stepNow }" :aria-current="i === s.stepNow ? 'step' : null">
        <span class="svc-steps__no">{{ i + 1 }}</span>
        <div><strong>{{ step.title }}</strong><span v-if="step.done" class="svc-steps__done">Đã xong</span>
          <p v-if="i === s.stepNow">{{ step.hint }}</p>
          <button v-if="i === s.stepNow && step.action" type="button" class="svc-steps__action" @click="step.action.run">{{ step.action.label }}</button>
        </div>
      </li>
    </ol>
    <p class="svc-steps__hint">Đơn vị đã dùng TrustBook? Nhờ quản trị đơn vị cấp quyền cho email này, hoặc mở liên kết trong thư mời.</p>
    <p class="svc-steps__hint">Muốn xem trước một tháng sổ sách? Mở <router-link to="/don-vi-mau" data-testid="sample-link">đơn vị mẫu</router-link> (dữ liệu giả, chỉ xem) hoặc đọc <router-link to="/huong-dan/bat-dau">hướng dẫn bắt đầu</router-link>.</p>
  </section>
</template>

<script>
// R7.3 and spec P3: the start frame above the plan card while the account has no accounting unit.
export default { name: 'StartSteps', inject: { s: 'svc' }}
</script>

<style scoped>
.svc-steps { background: var(--tb-surface); border: 1px solid var(--tb-line); padding: 20px; margin: 0 0 18px; }
.svc-steps h2 { margin: 0; font-size: 20px; }
.svc-steps ol { list-style: none; margin: 14px 0; padding: 0; border-top: 1px solid var(--tb-line); }
.svc-steps li { display: flex; gap: 14px; padding: 12px 0 12px 12px; border-bottom: 1px solid var(--tb-line); border-left: 3px solid transparent; color: var(--tb-muted); }
.svc-steps li.is-now { border-left-color: var(--tb-seal); color: var(--tb-ink); }
.svc-steps li.is-done { color: var(--tb-ink); }
.svc-steps__no { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border: 1px solid #A9B1C2; border-radius: 50%; font-weight: 700; font-variant-numeric: tabular-nums; }
.svc-steps li.is-now .svc-steps__no { background: var(--tb-brand); border-color: var(--tb-brand); color: #fff; }
.svc-steps strong { font-weight: 700; }
.svc-steps__done { margin-left: 10px; color: var(--tb-ok); font-weight: 600; font-size: 14px; }
.svc-steps li p { margin: 6px 0 0; line-height: 1.55; }
.svc-steps__hint { font-size: 13.5px; color: var(--tb-muted); }
.svc-steps__action { margin-top: 10px; min-height: 40px; padding: 8px 16px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.svc-steps__go { display: inline-block; margin-top: 4px; font-weight: 600; }
</style>
