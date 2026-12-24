<template>
  <main class="tb-page voucher" :data-editor-path="mountedPath">
    <header class="tb-heading">
      <div class="voucher-heading-text">
        <router-link class="tb-link" to="/portal/documents">Sổ chứng từ</router-link>
        <h1><i class="el-icon-tickets voucher-icon" aria-hidden="true" />{{ routeTitle || 'Chứng từ nháp' }}</h1>
        <p>{{ unitName }} · <strong class="tb-mst">MST {{ context.mst }}</strong> · <span v-if="context.year">Năm {{ context.year }}</span><router-link v-else class="tb-link" to="/portal/units">Chọn năm tài chính</router-link></p>
      </div>
      <button class="tb-primary" @click="startNew">Lập chứng từ nháp</button>
    </header>
    <p v-if="error" class="tb-notice" role="alert">
      {{ error }} <button v-if="!draft" @click="load">Tải lại</button>
    </p>
    <p v-if="kindsFailed" class="tb-notice" role="status">
      Chưa tải được danh mục loại chứng từ, đang dùng danh mục có sẵn.
      <button type="button" class="tb-link" @click="$store.dispatch('vouchers/loadKinds', true)">Tải lại</button>
    </p>
    <p v-if="otherYearDraft && !draft" class="tb-notice" role="status" data-testid="draft-other-year">
      Phiếu "{{ otherYearDraft.title }}" lập khi đang chọn năm làm việc {{ otherYearDraft.details.year }}, {{ context.year ? 'bạn đang ở năm ' + context.year : 'bạn chưa chọn năm làm việc' }}.
      <button v-if="hasYear(otherYearDraft)" type="button" class="tb-primary" @click="openInYear(otherYearDraft)">Chuyển sang năm {{ otherYearDraft.details.year }} và mở</button>
      <template v-else>Chưa mở được: đơn vị không có năm này hoặc bạn không còn quyền ở năm đó. Liên hệ quản trị đơn vị.</template>
    </p>
    <section v-if="draft" class="tb-panel entry-panel">
      <form ref="form" novalidate @submit.prevent="save()" @keydown="editorKey">
        <p v-if="data.invoice" class="tb-source">
          Hóa đơn {{ data.invoice.series }} · {{ data.invoice.number }} · {{ data.invoice.gross }}
          ({{ data.invoice.currency }})
        </p>
        <div class="tb-form">
          <label>Loại chứng từ<select
            v-model="data.kind"
            :disabled="!!routeKind || hasOtherLines || !!voucherNumber"
            @change="changeKind"
          >
            <option v-for="v in vouchers" :key="v[1]">{{ v[0] }}</option>
          </select></label>
          <label>Ngày chứng từ<input
            ref="date"
            v-model="draft.date"
            placeholder="dd/mm/yyyy"
            @blur="formatDate"
          ></label>
          <label>Nội dung<input v-model="draft.title" maxlength="180"></label>
          <div class="lookup-field">
            <label>Tiền tệ<input
              ref="currency"
              v-model.trim="data.currency"
              maxlength="3"
              @blur="data.currency = data.currency.toUpperCase()"
              @keydown="lookupKey($event, data, 'currency', 'currencies')"
            ></label>
            <button
              type="button"
              aria-label="Tra cứu Tiền tệ"
              title="Tra cứu tiền tệ (F2)"
              @click="showLookup(data, 'currency', 'currencies', $event.currentTarget.previousElementSibling.querySelector('input'))"
            >
              <i class="el-icon-search" aria-hidden="true" />
            </button>
          </div>
          <label v-if="foreign">Tỷ giá (VND/{{ currencyCode }})<input
            ref="rateInput"
            :value="data.rateInput || ''"
            inputmode="decimal"
            placeholder="Ví dụ 25.450"
            @input="$set(data, 'rateInput', $event.target.value.trim())"
          ></label>
        </div>
        <p v-if="foreign && !rateValue" class="issue">Nhập tỷ giá quy đổi {{ currencyCode }} sang VND. Số tiền nhập theo {{ currencyCode }}, sổ ghi theo VND.</p>
        <p v-if="context.year && validDate && validDate.slice(0, 4) !== context.year" class="issue">
          Ngày chứng từ thuộc năm khác năm đang làm việc. Nháp vẫn lưu được và nằm ở năm làm việc {{ context.year }}; muốn gửi duyệt thì ngày phải trong năm {{ context.year }}.<template v-if="voucherNumber"> Phiếu đã có số nên không chuyển sang năm khác được.</template>
        </p>
        <p v-if="voucherNumber && !routeKind" class="tb-source kind-locked">
          Phiếu đã có số nên không đổi được loại. Cần loại khác thì {{ canDelete ? 'xóa bản nháp này và lập phiếu mới' : 'lập phiếu mới' }}.
        </p>
        <p v-if="draft.date && !validDate" class="issue">Ngày chứng từ chưa hợp lệ. Ví dụ 01/02/2026.</p>
        <p class="identity">
          <span>Số chứng từ · {{ voucherNumber || numberPending }}<template v-if="data.header.hienSoChungTu === false">, không in trên chứng từ</template></span>
          <span>STT ghi sổ · {{ reviewMeta && reviewMeta.stt_gs != null ? reviewMeta.stt_gs : 'Chưa cấp (cấp khi ghi sổ)' }}</span>
        </p>
        <details ref="transaction" open class="transaction-info">
          <summary>Thông tin giao dịch<span class="filled-note">{{ transactionSummary }}</span></summary>
          <div class="tb-form">
            <template v-for="f in visibleHeader">
              <label v-if="f[2] === 'flag'" :key="f[0]" class="check-field">
                <input v-model="data.header[f[0]]" type="checkbox">
                {{ f[1] }}
              </label>
              <label v-else-if="f[2] === 'payment'" :key="f[0]">{{ f[1] }}
                <select :value="paymentCode" :aria-label="f[1]" @change="setPayment($event.target.value)">
                  <option value="">Chưa chọn</option>
                  <option v-for="m in paymentChoices" :key="m[0]" :value="m[0]">{{ m[1] }}</option>
                </select>
              </label>
              <div v-else-if="isLookup(f[2])" :key="f[0]" class="lookup-field">
                <label>{{ f[1] }}<input v-model="data.header[f[0]]" :data-header="f[0]" :maxlength="{ soTaiKhoan: 50, nganHang: 150 }[f[0]]" :aria-label="f[1]" :title="'F2 để tra cứu ' + f[1]" @input="headerInput(f[0])" @keydown="lookupKey($event, data.header, f[0], f[2])"></label>
                <button
                  type="button"
                  :aria-label="'Tra cứu ' + f[1]"
                  :title="'Tra cứu ' + f[1] + ' (F2)'"
                  @click="showLookup(data.header, f[0], f[2], $event.currentTarget.previousElementSibling.querySelector('input'))"
                >
                  <i class="el-icon-search" aria-hidden="true" />
                </button>
                <small v-if="f[0] === 'tenNguoiGiaoDich' && data.header.maNguoiGiaoDich" class="lookup-code">{{ data.header.maNguoiGiaoDich }}</small>
              </div>
              <label v-else-if="f[0]==='email'" :key="f[0]">Email<input v-model="data.header.email" data-header="email" maxlength="254" inputmode="email" @blur="trimEmail"></label>
              <label v-else :key="f[0]">{{ f[1] }}<input v-model="data.header[f[0]]"></label>
              <div v-if="f[0] === 'soTaiKhoan' && bankQuestion" :key="f[0] + '-ask'" class="bank-ask" role="status">
                <template v-if="data.header.luuTaiKhoan === 'true'">
                  <span>Tài khoản này sẽ được lưu vào danh mục khi lưu phiếu.</span>
                  <button type="button" class="tb-link" @click="answerBank(false)">Không lưu nữa</button>
                </template>
                <template v-else>
                  <span>Lưu tài khoản này cho lần sau?</span>
                  <button type="button" class="tb-link bank-ask__yes" @click="answerBank(true)">Lưu</button>
                  <button type="button" class="tb-link bank-ask__no" @click="answerBank(false)">Không</button>
                </template>
              </div>
            </template>
          </div>
        </details>
        <div v-if="issues.length" class="tb-notice" role="alert">
          <template v-for="(issue,n) in issues">
            <button :key="'issue-' + n" type="button" class="tb-link" @click="focusIssue(issue)">
              {{ issue.server ? issue.message : (issue.tab==='header' ? 'Đầu phiếu' : sections[issue.tab][0]+' · Dòng '+(issue.rowIndex+1)) + ' · ' + issue.fieldLabel + ': ' + issue.message }}
            </button>
            <router-link v-if="issue.link" :key="'link-' + n" class="tb-link issue-link" :to="issue.link">Mở màn khai báo</router-link>
          </template>
          <button type="button" @click="retryAction === 'submit' ? submitReview() : save()">Thử lại</button>
        </div>
        <div v-if="conflicts.length" class="tb-notice">
          Dữ liệu sửa tay khác đối tác hoặc tài khoản mới.
          <button type="button" @click="acceptChanges()">Cập nhật theo đối tác mới</button>
          <button type="button" @click="conflicts=[]">Giữ nguyên</button>
        </div>
        <div v-for="action in taxActions" :key="action.side+action.code" class="tb-notice">
          <span v-if="action.type==='warn'">Tổng hạch toán {{ action.code }} khác tiền thuế {{ action.value }}</span>
          <button v-else-if="action.type==='drop'" type="button" @click="applyTax(action)">Bỏ dòng thuế {{ action.code }} vì hóa đơn không khấu trừ</button>
          <button v-else type="button" @click="applyTax(action)">{{ action.type==='add' ? 'Thêm' : 'Cập nhật' }} dòng thuế {{ action.code }} = {{ action.value }}</button>
        </div>
        <div v-if="deduction" class="tb-notice deduction" role="status">
          <span v-if="deduction.stock">Thuế không khấu trừ {{ deduction.text }} được cộng vào giá trị hàng nhập theo thành tiền khi ghi sổ. Số tiền hạch toán đang nhập chưa gồm phần này.</span>
          <label v-else>Cộng thuế không khấu trừ {{ deduction.text }} khi ghi sổ vào
            <select :value="deduction.chosen" @change="chooseDeduction($event.target.value)">
              <option value="">Chọn dòng Nợ chi phí</option>
              <option v-for="line in deduction.lines" :key="line.row.key" :value="line.row.key">Dòng {{ line.n }} · Nợ {{ line.row.debit }} · {{ line.row.amount }}</option>
            </select></label>
        </div>
        <div v-if="allocationIssues.length" class="tb-notice" role="alert" data-testid="allocation-issues">
          <strong>Đối chiếu phân bổ (xem trước):</strong>
          <button v-for="(issue, n) in allocationIssues" :key="'alloc-' + n" type="button" class="tb-link" @click="focusIssue(issue)">
            {{ issue.message }}
          </button>
        </div>
        <div v-if="isLegacyTab" class="tb-notice" role="status" data-testid="legacy-tab-warning">
          TAB này chứa dữ liệu cũ không thuộc loại chứng từ hiện tại. Bạn có thể xem hoặc xóa dòng cũ; không thêm dòng mới vào TAB trái loại.
        </div>
        <div class="section-tabs tb-tabbar" aria-label="Phần chứng từ">
          <button v-for="s in tabs" :key="s" type="button" :aria-pressed="tab === s" @click="switchTab(s)">
            {{ sections[s][0] }}<template v-if="isLegacySection(s)"> (dữ liệu cũ)</template>
          </button>
        </div>
        <div class="tb-section grid-head">
          <div>
            <h2>{{ sections[tab][0] }}</h2>
            <p class="grid-count">{{ filledLines }} dòng có dữ liệu<span v-if="autoHint">. {{ autoHint }}</span></p>
          </div>
          <div class="grid-actions">
            <label v-if="tab === 'entries'" class="grid-toggle"><input v-model="expanded" type="checkbox"> Cột mở rộng</label>
            <button v-if="tab === 'stockIn' || tab === 'stockOut'" type="button" class="tb-secondary" data-testid="quick-create-item-btn" @click="openQuickItem(lines[mobileIndex] || lines[0], mobileIndex)">+ Thêm nhanh vật tư</button>
            <button type="button" class="tb-secondary grid-add" :disabled="isLegacyTab" @click="addLine"><i class="el-icon-plus" aria-hidden="true" />Thêm dòng</button>
          </div>
        </div>
        <details class="keys">
          <summary>Phím tắt và cách nhập nhanh</summary>
          <dl class="keys-list">
            <dt>Enter, Shift+Enter</dt><dd>Sang ô kế tiếp, quay lại ô trước. Hết dòng thì tự thêm dòng mới</dd>
            <dt>F2</dt><dd>Tra cứu mã tài khoản, đối tác, vật tư, kho. Ô tài khoản mở tra cứu bằng phím cách</dd>
            <dt>Ctrl+D</dt><dd>Chép giá trị ô cùng cột ở dòng trên</dd>
            <dt>500k, 2tr, 1,5tr, 3 tỷ</dt><dd>Gõ tắt số tiền, rời ô thì đổi thành 500.000, 2.000.000...</dd>
            <dt>=1.200*3</dt><dd>Gõ phép tính bắt đầu bằng dấu bằng, dùng + - * / và ngoặc</dd>
            <dt>Tự tính</dt><dd>Thành tiền, Thanh toán, Tiền thuế, Tổng tiền tự điền khi ô còn trống. Gõ đè thì giữ số bạn nhập</dd>
            <dt>Ctrl+S, Ctrl+Enter</dt><dd>Lưu nháp, lưu và nhập phiếu tiếp</dd>
          </dl>
        </details>
        <div class="mobile-lines">
          <button type="button" class="tb-secondary" @click="$refs.date.focus()">Trở về đầu phiếu</button>
          <label>Dòng đang sửa
            <select v-model.number="mobileIndex">
              <option v-for="(row, i) in lines" :key="row.key" :value="i">Dòng {{ i + 1 }}</option>
            </select></label>
        </div>
        <div class="grid-scroll">
          <table class="tb-grid" :aria-label="sections[tab][0]">
            <thead>
              <tr>
                <th>Dòng</th>
                <template v-for="f in fields">
                  <th :key="f[0]" :class="{ numeric: isRightAligned(f) }">{{ f[1] }}</th>
                  <th v-if="tab === 'stockOut' && f[0] === 'soLuong'" :key="f[0] + '-ton'" class="numeric">Tồn</th>
                </template>
                <th class="row-action"><span class="sr-only">Bỏ dòng</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in lines" :key="row.key" :class="{ 'mobile-selected': i === mobileIndex }">
                <th scope="row">{{ i + 1 }}</th>
                <template v-for="(f, col) in fields">
                  <td :key="f[0]" :data-label="f[1]" :class="{ 'ledger-memo': tab === 'entries' && f[0] === 'memo' }">
                    <div class="cell">
                      <input
                        v-if="f[2] === 'flag'"
                        v-model="row[f[0]]"
                        type="checkbox"
                        :aria-label="f[1]"
                        :data-cell="col"
                        :data-row="i"
                        @change="deriveRow(row)"
                      >
                      <input
                        v-else
                        v-model="row[f[0]]"
                        :aria-label="f[1]"
                        :data-cell="col"
                        :data-row="i"
                        :class="{ numeric: isRightAligned(f), invalid: cellError(row, f), 'auto-cell': isAuto(row, f[0]) }"
                        :title="isAuto(row, f[0]) ? 'Tự tính. Gõ đè để nhập số khác' : null"
                        :aria-invalid="!!cellError(row, f)"
                        :inputmode="isNumeric(f) ? 'decimal' : 'text'"
                        :placeholder="suggestion(row, f) || (f[2] === 'date' ? 'dd/mm/yyyy' : null)"
                        @focus="rememberCell(row,f)"
                        @blur="formatCell(row, f,$event.target)"
                        @keydown="lookupKey($event, row, f[0], f[2])"
                      >
                      <button
                        v-if="isLookup(f[2])"
                        type="button"
                        tabindex="-1"
                        :aria-label="'Tra cứu ' + f[1]"
                        :title="'Tra cứu ' + f[1] + ' (F2)'"
                        @click="showLookup(row, f[0], f[2], $event.currentTarget.previousElementSibling)"
                      >
                        <i class="el-icon-search" aria-hidden="true" />
                      </button>
                    </div>
                    <small v-if="f[0]==='tienThue' && taxDiff(row,scale)" class="issue">Chênh lệch thuế {{ taxDiff(row,scale) }}</small>
                    <small v-if="f[0]==='hangHoaChiuThue' && goodsName(row)">{{ goodsName(row) }}</small>
                    <small v-if="row.thueKhongKhauTru && (tab==='entries' && f[0]==='amount' || tab==='stockIn' && f[0]==='thanhTien')">+ {{ money(row.thueKhongKhauTru) }} thuế không khấu trừ</small>
                    <small v-if="tab==='invoiceOut' && f[0]==='soHoaDon' && populated(row) && !row.soHoaDon">{{ awaitingIssue(row) ? 'Chờ phát hành, điền hóa đơn sau khi ghi sổ' : 'Chưa có số hóa đơn, mới lưu nháp được' }}</small>
                    <template v-if="detailConflict(row,f[0])">
                      <button type="button" @click="acceptChanges(row,f[0])">Cập nhật</button>
                      <button type="button" @click="acceptChanges(row,f[0],true)">Xóa</button>
                    </template>
                    <button
                      v-if="cellError(row, f)"
                      type="button"
                      tabindex="-1"
                      class="issue inline-issue"
                      @click="focusCell(i, col)"
                    >
                      Dòng {{ i + 1 }} · {{ cellError(row, f) }}
                    </button>
                    <router-link v-if="detailLink(row, f)" class="tb-link detail-link" :to="detailLink(row, f).to">{{ detailLink(row, f).text }}</router-link>
                  </td>
                  <td v-if="tab === 'stockOut' && f[0] === 'soLuong'" :key="f[0] + '-ton'" data-label="Tồn" class="numeric stock-cell">
                    <template v-if="stockFor(row)">
                      <span>{{ stockFor(row).text }}</span>
                      <small v-if="stockFor(row).undeclared">chưa khai tồn đầu năm</small>
                      <small v-else-if="stockFor(row).confirmedZero">đã xác nhận tồn đầu = 0</small>
                      <small v-if="stockFor(row).short" class="issue">Xuất quá tồn {{ stockFor(row).short }}</small>
                    </template>
                    <small v-if="costRefFor(row)" class="cost-ref" data-testid="stockout-cost-ref">
                      <template v-if="costRefFor(row).needAccount">Chọn TK xuất để tra giá vốn tham khảo</template>
                      <template v-else-if="costRefFor(row).loading">Đang tra giá vốn tham khảo…</template>
                      <template v-else-if="costRefFor(row).data">
                        Giá vốn tham khảo:
                        <strong>{{ costRefFor(row).data.unitCost == null ? 'Chưa xác định' : money(costRefFor(row).data.unitCost) }}</strong>
                        <span v-if="costRefFor(row).data.provisional" class="issue"> · Giá tạm</span>
                        <span v-if="costRefFor(row).data.sourceVersion"> ({{ costRefFor(row).data.sourceVersion }})</span>
                      </template>
                    </small>
                  </td>
                </template>
                <td class="row-action">
                  <button
                    v-if="tab === 'entries' && i > 0"
                    type="button"
                    class="row-drop"
                    :aria-label="'Đưa dòng ' + (i + 1) + ' lên'"
                    title="Đưa dòng lên"
                    @click="reorderEntry(i, i - 1)"
                  >↑</button>
                  <button
                    v-if="tab !== 'entries'"
                    type="button"
                    class="row-drop"
                    :aria-label="'Phân bổ dòng ' + (i + 1)"
                    title="Phân bổ nhiều đích"
                    @click="openAllocations(tab, row, i)"
                  >⇄</button>
                  <button type="button" class="row-drop" :aria-label="'Bỏ dòng ' + (i + 1)" :title="'Bỏ dòng ' + (i + 1)" @click="drop(i)">
                    <i class="el-icon-delete" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            </tbody>
            <tfoot v-if="hasTotals">
              <tr>
                <th scope="row">Cộng</th>
                <template v-for="f in fields">
                  <td :key="f[0]" :class="{ numeric: isRightAligned(f) }">
                    <template v-if="f[2] === 'money'">{{ columnSums[f[0]] === null ? 'Có ô sai' : columnSums[f[0]] }}</template>
                  </td>
                  <td v-if="tab === 'stockOut' && f[0] === 'soLuong'" :key="f[0] + '-ton'" />
                </template>
                <td class="row-action" />
              </tr>
            </tfoot>
          </table>
        </div>
        <div v-if="removed && removed.tab === tab" class="undo-strip" role="status">
          <span>Đã bỏ dòng {{ removed.i + 1 }}.</span>
          <button type="button" class="tb-secondary" @click="undo"><i class="el-icon-refresh-left" aria-hidden="true" />Hoàn tác bỏ dòng</button>
        </div>
        <footer class="save-bar">
          <div>
            Tổng hạch toán<span v-if="data.currency"> ({{ data.currency.toUpperCase() }})</span> <strong>{{ totals.total }}</strong><span v-if="vndTotal">, quy đổi <strong>{{ vndTotal }}</strong> VND</span> · {{ entryCount }} dòng
            <small v-if="totals.invalid"> · {{ totals.invalid }} dòng chưa tính</small><small v-if="gap" class="gap-note" data-testid="stock-gap"> Hạch toán {{ gap.startsWith('-') ? 'thiếu' : 'thừa' }} {{ gap.replace('-', '') }} so với vật tư và thuế đầu vào.</small><small v-for="hint in invoiceHints" :key="hint" class="gap-note" data-testid="invoice-hint"> {{ hint }}</small><span role="status">{{ status }}</span>
          </div>
          <button v-if="canDelete" type="button" class="tb-secondary draft-delete" :disabled="busy" @click="removeDraft">Xóa nháp</button>
          <button type="button" class="tb-secondary" :disabled="busy" @click="submitReview">Gửi duyệt</button>
          <button type="submit" class="tb-primary" :disabled="busy">Lưu nháp</button>
          <button type="button" class="tb-secondary" :disabled="busy" @click="saveNext">Lưu nháp và nhập phiếu tiếp</button>
        </footer>
        <div v-if="conflict" class="tb-notice">
          <button type="button" @click="inspectConflict = !inspectConflict">Xem bản đã lưu</button>
          <button type="button" @click="copyConflict">Lưu thành bản nháp khác</button>
          <div v-if="inspectConflict">
            <p>{{ conflict.title }} · {{ conflict.date }} · {{ rowTotal(conflict) }}</p>
            <ul>
              <li v-for="(line, n) in conflict.details.entries" :key="n">
                Dòng {{ n + 1 }} · {{ line.debit || '-' }} / {{ line.credit || '-' }} ·
                {{ line.inputAmount || line.amount || '-' }} ({{ conflict.details.currency || (conflict.details.invoice && conflict.details.invoice.currency) || 'VND' }}) · {{ line.memo }}
              </li>
            </ul>
            <button type="button" @click="replaceConflict">Mở bản đã lưu</button>
          </div>
        </div>
      </form>
    </section>
    <section class="tb-panel">
      <div class="tb-section"><h2>Bản nháp của tôi</h2></div>
      <p v-if="$route.query.from && $route.query.to" class="tb-source">Ngày chứng từ từ {{ $route.query.from }} đến {{ $route.query.to }} · <router-link to="/portal/drafts" class="tb-link">Xem cả năm</router-link></p>
      <p v-if="!visibleRows.length" class="tb-notice">
        {{ loading ? 'Đang tải bản nháp…' : 'Chưa có chứng từ nháp trong kỳ.' }}
      </p>
      <div v-for="r in visibleRows" :key="r.id" class="tb-listrow">
        <span>{{ r.details.inputDate || r.date }}</span>
        <button class="tb-link" @click="openSaved(r)">{{ r.title }}</button><span>{{ r.details.kind }}</span>
        <span>{{ rowTotal(r) }}</span><small>{{ r.details.savedAt ? localTime(r.details.savedAt) : '' }}</small>
      </div>
      <template v-if="visibleOtherRows.length">
        <p class="tb-source">Bản nháp lập ở năm làm việc khác: {{ visibleOtherRows.length }}</p>
        <div v-for="r in visibleOtherRows" :key="r.id" class="tb-listrow" data-testid="other-year-row">
          <span>{{ r.details.inputDate || r.date }}</span>
          <span>{{ r.title }}</span><span>{{ r.details.kind }}</span>
          <span>{{ rowTotal(r) }}</span><small>Lập ở năm {{ r.details.year }}</small>
          <button v-if="hasYear(r)" type="button" class="tb-link" @click="openInYear(r)">Chuyển sang năm {{ r.details.year }} và mở</button>
          <small v-else>Không mở được vì đơn vị không có năm này hoặc bạn không còn quyền</small>
        </div>
      </template>
    </section>
    <el-dialog
      :visible="!!leaveDecision"
      title="Rời phiếu đang nhập"
      width="min(480px, 95vw)"
      :close-on-click-modal="false"
      @close="finishLeave('stay')"
    >
      <p>Phiếu có thay đổi chưa lưu. Bạn muốn làm gì?</p>
      <div slot="footer" class="tb-actions draft-dialog-actions">
        <button type="button" class="tb-secondary" @click="finishLeave('stay')">Ở lại</button>
        <button type="button" class="tb-secondary" @click="finishLeave('discard')">Bỏ thay đổi</button>
        <button class="tb-primary" @click="finishLeave('save')">Lưu nháp và tiếp tục</button>
      </div>
    </el-dialog>
    <el-dialog
      :visible="expired"
      title="Đăng nhập lại để lưu bản nháp"
      width="min(440px, 95vw)"
      @close="
        expired = false
        password = ''
      "
    >
      <form class="tb-form" @submit.prevent="resumeSession">
        <label>Tên đăng nhập<input v-model="username" autocomplete="username" required></label>
        <label>Mật khẩu<input
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
        ></label>
        <p v-if="authError" role="alert">{{ authError }}</p>
        <button class="tb-primary" :disabled="authBusy">Đăng nhập lại</button>
      </form>
    </el-dialog>
    <el-dialog
      :visible="!!allocationEditor"
      title="Phân bổ dòng sang nhiều dòng hạch toán"
      width="min(680px, 95vw)"
      @close="allocationEditor = null"
    >
      <div v-if="allocationEditor" class="alloc-editor">
        <p class="tb-help">Gắn dòng {{ sections[allocationEditor.tab][0] }} #{{ allocationEditor.rowIndex + 1 }} vào một hoặc nhiều dòng hạch toán bằng ID ổn định. Máy chủ sẽ kiểm tra lại trước khi lưu/duyệt.</p>
        <div v-for="(item, idx) in allocationEditor.list" :key="idx" class="alloc-row">
          <select v-model="item.entryId" aria-label="Dòng hạch toán đích">
            <option value="">Chọn dòng hạch toán</option>
            <option v-for="(entry, eIdx) in populatedEntries" :key="entry.lineId || entry.key" :value="entry.lineId || entry.key">
              Dòng {{ eIdx + 1 }} · Nợ {{ entry.debit || '-' }} / Có {{ entry.credit || '-' }} · {{ entry.amount || '0' }}
            </option>
          </select>
          <select v-model="item.role" aria-label="Vai trò phân bổ">
            <option v-for="r in ALLOCATION_ROLES" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
          <input v-model.trim="item.amount" inputmode="decimal" placeholder="Số tiền gốc" aria-label="Số tiền phân bổ">
          <input v-if="foreign" v-model.trim="item.baseAmount" inputmode="decimal" placeholder="Quy đổi VND" aria-label="Tiền quy đổi VND">
          <button type="button" class="tb-secondary" @click="allocationEditor.list.splice(idx, 1)">Xóa</button>
        </div>
        <div class="tb-actions">
          <button type="button" class="tb-secondary" @click="addAllocationRow">+ Thêm đích</button>
          <button type="button" class="tb-secondary" @click="autoDistributeAllocations">Chia tự động theo phần dư lớn nhất</button>
          <button type="button" class="tb-primary" @click="saveAllocationEditor">Áp dụng phân bổ</button>
        </div>
      </div>
    </el-dialog>
    <el-dialog
      :visible="!!quickItem"
      title="Thêm nhanh vật tư hàng hóa"
      width="min(520px, 95vw)"
      @close="quickItem = null"
    >
      <form v-if="quickItem" class="tb-form quick-item-form" data-testid="quick-item-form" @submit.prevent="submitQuickItem">
        <p class="tb-help">Thẻ vật tư dùng chung nhiều kho trong đơn vị và được lưu độc lập, không làm mất bản nháp đang nhập.</p>
        <p v-if="quickItem.error" class="tb-notice" role="alert" data-testid="quick-item-error">
          {{ quickItem.error }}
          <button v-if="quickItem.existing" type="button" class="tb-link" data-testid="quick-item-use-existing" @click="useExistingQuickItem">Chọn vật tư đã có</button>
        </p>
        <label>Mã vật tư (giữ nguyên số 0 đầu)<input v-model.trim="quickItem.code" maxlength="50" required data-testid="quick-item-code"></label>
        <label>Tên vật tư<input v-model.trim="quickItem.name" maxlength="200" required data-testid="quick-item-name"></label>
        <label>Nhóm vật tư
          <select v-if="itemGroups.length" v-model="quickItem.groupId" required data-testid="quick-item-group">
            <option value="" disabled>Chọn nhóm vật tư</option>
            <option v-for="g in itemGroups" :key="g.id || g.code" :value="g.code || g.id">{{ g.code ? g.code + ' - ' + g.name : g.name }}</option>
          </select>
          <input v-else v-model.trim="quickItem.groupId" maxlength="50" required data-testid="quick-item-group">
        </label>
        <label>Đơn vị tính (ĐVT)<input v-model.trim="quickItem.uom" maxlength="30" required data-testid="quick-item-uom"></label>
        <label>Tài khoản kho (bắt buộc)
          <select v-model="quickItem.account" required data-testid="quick-item-account-select" @change="syncQuickAccount">
            <option value="" disabled>Chọn tài khoản kho chính</option>
            <option v-for="acc in stockAccountOptions" :key="acc" :value="acc">{{ acc }}</option>
          </select>
        </label>
        <label>Các tài khoản kho được phép (cách nhau dấu phẩy)<input v-model.trim="quickItem.accountsText" placeholder="Ví dụ: 1561, 152" maxlength="100" required data-testid="quick-item-accounts"></label>
        <div class="tb-actions">
          <button type="button" class="tb-secondary" :disabled="quickItem.busy" @click="quickItem = null">Hủy</button>
          <button type="submit" class="tb-primary" :disabled="quickItem.busy" data-testid="quick-item-submit">Lưu và chọn</button>
        </div>
      </form>
    </el-dialog>
    <voucher-lookup
      v-if="lookup"
      ref="lookup"
      :label="lookupTitle"
      :items="lookupItems"
      :busy="lookupBusy"
      :error="lookupError"
      :initial-term="lookup.term"
      :filter-note="filterNote"
      :can-show-all="!!filterNote"
      :can-quick-create="lookup.source === 'items'"
      :show-all-label="lookup.source === 'items' ? undefined : 'Xem tất cả đối tác'"
      @show-all="showAll"
      @quick-create="quickCreateFromLookup"
      @retry="loadLookup"
      @cancel="closeLookup()"
      @choose="closeLookup"
    />
  </main>
</template>
<script>
import Big from 'big.js'
import { vouchers, displayValue } from './catalog'
import { banks } from './banks'
import { readWork, saveWork, removeWork } from './work'
import request from '@/utils/request'
import VoucherLookup from './VoucherLookup'
import { expandAmount, derive, columnTotals, stockGap, invoiceCheck, isInvoiceIssue, issueText, taxRate, taxDiff, serializeTaxRate, syncTaxEntry, nonDeductibleTax, goodsLines, expenseLines, allocateTax } from './voucher-assist'
import { ALLOCATION_ROLES, allocateLargestRemainder, ensureLineId, moveEntryRow, reconcileAllocations, formatServerIssue, plainMessage } from './voucher-allocations'
import { quickCreateItem, normalizeItem, openingStatusText, groupCodeFor, isUuid, servesWarehouse, holdsAccount, DEFAULT_STOCK_ACCOUNTS } from './item-warehouse'
import { SERVER_ERROR_TEXT } from '@/utils/server-error'
import { fetchCostReference } from './stock-cost'
import { paymentMethods, legacyPayments, defaultPayment, resolvePaymentCode, partnerRole, yearItems } from './voucher-fields'
import {
  blankLine,
  sections,
  ledgerDetails,
  headerFields,
  voucherSections,
  kindByName,
  populated,
  summarize,
  isoDate,
  localDate,
  parseAmount,
  lineAmount,
  moneyText,
  fold
} from './voucher-fields'
import { newDraft, editDraft, storedDraft, isPopulatedDraftLine, signature, sameWrite, resendOnce, noAnswer } from './voucher-draft'
import { profile, loadProfile, displayName } from '@/utils/profile'
import { voucherContext, registerWorkGuard, releaseWorkGuard } from './voucher-session'
import { setUnit } from '@/utils/work-unit'

export default {
  name: 'VoucherDrafts',
  components: { VoucherLookup },
  data() {
    return {
      mountedPath: this.$route.path,
      vouchers,
      sections,
      issues: [], retryAction: 'save', conflicts: [], paymentManual: false, validating: false, detailsCache: {},
      context: voucherContext(),
      unitName: '',
      unitYears: [],
      rows: [],
      otherRows: [],
      otherYearDraft: null,
      draft: null,
      reviewMeta: null,
      // True once it is known whether this draft has a review; only drafts without one can be deleted.
      reviewChecked: false,
      // Sections an older draft already filled although its kind has no such tab (SPEC B4).
      keptTabs: [],
      // The name filled in as the person on a voucher without a partner, so it can be taken back.
      authorFilled: '',
      // Account and partner the person declined to save.
      bankDeclined: '',
      // Stock on hand on the voucher date, for the issue lines.
      stock: { date: '', rows: null },
      // Reference unit cost by warehouse|item|account|date (never computed on FE).
      costRefs: {},
      baseline: '',
      loading: false,
      busy: false,
      error: '',
      conflict: null,
      inspectConflict: false,
      tab: 'entries',
      expanded: false,
      mobileIndex: 0,
      removed: null,
      catalogs: {},
      lookup: null,
      lookupBusy: false,
      lookupError: '',
      lookupLabels: {
        details: 'chi tiết tài khoản', customerDetails: 'khách hàng', supplierDetails: 'nhà cung cấp', accountDetails: 'chi tiết tài khoản',
        taxableGoods: 'hàng hóa chịu thuế', itemGroups: 'nhóm vật tư',
        accounts: 'tài khoản', partners: 'đối tác', customers: 'khách hàng', suppliers: 'nhà cung cấp', items: 'vật tư',
        partnerBanks: 'tài khoản ngân hàng đối tác', warehouses: 'kho', bankNames: 'ngân hàng', contacts: 'người giao dịch', currencies: 'tiền tệ'
      },
      leaveDecision: null,
      expired: false,
      username: '',
      password: '',
      authError: '',
      authBusy: false,
      lastAttempt: null,
      // Bumped after the helper fills cells, so the template re-reads which cells were filled automatically.
      autoTick: 0,
      previousValue: '',
      ALLOCATION_ROLES,
      allocationEditor: null,
      quickItem: null,
      itemGroups: []
    }
  },
  computed: {
    visibleRows() { return this.inPeriod(this.rows) },
    visibleOtherRows() { return this.inPeriod(this.otherRows) },
    data() {
      return this.draft && this.draft.details
    },
    routeKind() {
      const v = vouchers.find((v) => v[1] === this.$route.path)
      return v && v[0]
    },
    kinds() { return this.$store.getters['vouchers/kinds'] },
    kindsFailed() { return this.$store.state.vouchers.kindsFailed },
    routeTitle() {
      const kind = this.routeKind && kindByName(this.routeKind, this.kinds)
      return kind ? kind.menu_name : this.routeKind
    },
    voucherNumber() {
      return (this.draft && this.draft.voucher_number) || (this.reviewMeta && this.reviewMeta.voucher_number) || ''
    },
    numberPending() {
      const setting = this.$store.state.vouchers.setting
      if (!setting) return 'Chưa cấp'
      return setting.numbering === 'on_create' ? 'Chưa cấp (cấp khi lưu nháp lần đầu)' : 'Chưa cấp (cấp khi duyệt)'
    },
    canDelete() { return !!this.draft && this.draft.version > 0 && this.reviewChecked && !this.reviewMeta },
    role() { return partnerRole(this.data.kind, this.kinds) },
    visibleHeader() {
      const hidden = { supplier: ['khachHang'], customer: ['nhaCungCap'], none: ['khachHang', 'nhaCungCap'] }[this.role] || []
      return headerFields.filter(([key]) => this.data.header[key] || !hidden.includes(key))
    },
    paymentCode() { return this.data.header.hinhThucTT || '' },
    bankKey() {
      if (!this.data) return ''
      const account = String(this.data.header.soTaiKhoan || '').trim()
      const mst = String(this.data.header.maSoThue || '').trim()
      return account && mst ? mst + '|' + account : ''
    },
    // Asked only for an account the partner does not have yet (SPEC D4).
    bankQuestion() {
      const list = this.catalogs.partner_banks
      if (!this.bankKey || !list || this.bankDeclined === this.bankKey) return false
      return !list.some(bank => bank.partner + '|' + bank.code === this.bankKey)
    },
    // Tax of invoices marked as not deductible and where it goes; null when nothing is marked.
    pendingInvoice() {
      const setting = ((this.$store.state.vouchers || {}).setting)
      return !!(setting && setting.pending_invoice)
    },
    deduction() {
      if (!this.tabs.includes('invoiceIn')) return null
      const total = nonDeductibleTax(this.data, this.scale)
      if (!total.gt(0)) return null
      const lines = expenseLines(this.data)
      const chosen = lines.find(line => line.row.thueKhongKhauTru)
      return { total, text: moneyText(total.toFixed()), stock: goodsLines(this.data, this.scale).length > 0, lines, chosen: chosen ? chosen.row.key : '' }
    },
    stockDate() { return this.draft && this.tab === 'stockOut' ? this.validDate || '' : '' },
    // Lines of the same warehouse and item are added up before comparing (SPEC F4).
    issued() {
      const total = new Map()
      for (const row of this.data.stockOut || []) {
        const quantity = parseAmount(row.soLuong, 8)
        if (!row.maVatTu || !row.maKhoXuat || quantity === null) continue
        const key = JSON.stringify([row.maKhoXuat, row.maVatTu])
        total.set(key, (total.get(key) || Big(0)).plus(quantity))
      }
      return total
    },
    lookupTitle() {
      if (!this.lookup) return ''
      if (this.lookup.source === 'accountDetails' && /^141/.test(this.lookup.code)) return 'nhân viên'
      if (this.lookup.all && ['customers', 'suppliers', 'customerDetails', 'supplierDetails'].includes(this.lookup.source)) return 'đối tác'
      return this.lookupLabels[this.lookup.source]
    },
    transactionSummary() {
      const payment = this.paymentChoices.find(m => m[0] === this.paymentCode)
      return [this.data.partner, this.data.header.maSoThue, payment && payment[1]].filter(Boolean).join(' · ')
    },
    taxActions() {
      return this.invoiceActions().filter(a => a.type !== 'auto')
    },
    allowedTabs() {
      return voucherSections(this.data.kind, this.kinds, this.data.kindKey)
    },
    tabs() {
      const tabs = this.allowedTabs
      return tabs.concat(this.keptTabs.filter(tab => !tabs.includes(tab)))
    },
    isLegacyTab() {
      return this.isLegacySection(this.tab)
    },
    populatedEntries() {
      return (this.data && this.data.entries ? this.data.entries : []).filter(populated)
    },
    allocationIssues() {
      return this.data ? reconcileAllocations(this.data, this.scale, this.rateValue) : []
    },
    stockAccountOptions() {
      const fromCatalog = (this.catalogs.accounts || [])
        .filter(a => a && a.active !== false && /^15/.test(String(a.code || '')))
        .map(a => String(a.code))
      const set = new Set([...fromCatalog, ...DEFAULT_STOCK_ACCOUNTS])
      if (this.quickItem && this.quickItem.account) set.add(String(this.quickItem.account))
      return Array.from(set)
    },
    invoiceTabs() {
      return this.tabs.filter(tab => tab === 'invoiceIn' || tab === 'invoiceOut')
    },
    fields() {
      const fields = this.tab === 'entries' && this.expanded
        ? sections.entries[1].concat(ledgerDetails)
        : sections[this.tab][1]
      const currency = this.data.currency.trim().toUpperCase()
      return fields.map(field => {
        const [key, label, type] = field
        if (type !== 'money' && key !== 'donGiaVon' && key !== 'donGiaBan' && key !== 'chietKhau') return field
        return [key, currency ? label + ' (' + currency + ')' : label, type]
      })
    },
    lines() {
      return this.data[this.tab]
    },
    // The shared payment method list, plus a value an older draft already holds.
    paymentChoices() {
      const list = this.catalogs.payment_methods
      const base = (list || []).map(m => [m.code, legacyPayments[String(m.code).toUpperCase()] || m.name])
      for (const pair of paymentMethods) {
        if (!base.some(m => fold(m[0]) === fold(pair[0]))) base.push(pair)
      }
      const current = this.paymentCode
      if (current && !base.some(m => m[0] === current)) base.push([current, legacyPayments[current] || legacyPayments[current.toUpperCase()] || current])
      return base
    },
    // The role a partner lookup lists by default, '' when it lists every partner (SPEC B1, B2). The header
    // follows the voucher kind, an invoice line follows its tab, and accounts 131 and 331 follow the account.
    lookupSide() {
      if (!this.lookup) return ''
      const { source, row } = this.lookup
      if (source === 'customers' || source === 'customerDetails') return 'customer'
      if (source === 'suppliers' || source === 'supplierDetails') return 'supplier'
      if (source !== 'partners') return ''
      if (row === this.data.header) return ['customer', 'supplier'].includes(this.role) ? this.role : ''
      return { invoiceIn: 'supplier', invoiceOut: 'customer' }[this.tab] || ''
    },
    filterNote() {
      if (!this.lookup || this.lookup.all) return ''
      if (this.lookup.source === 'items') return this.itemFilters(this.lookup.row).filter(Boolean).join(' · ')
      return { customer: 'Đang hiện khách hàng', supplier: 'Đang hiện nhà cung cấp' }[this.lookupSide] || ''
    },
    lookupItems() {
      if (!this.lookup) return []
      const { source } = this.lookup
      const all = this.catalogs[this.catalogKey(source)] || []
      if (source === 'partnerBanks') {
        const mst = (this.data.header.maSoThue || '').trim()
        const active = all.filter(i => i.active !== 'false')
        return mst ? active.filter(i => i.partner === mst) : active
      }
      const { row } = this.lookup
      if (source === 'accountDetails') return this.detailSpec(this.lookup.code).items || []
      const side = this.lookup.all ? '' : this.lookupSide
      const ofSide = side ? all.filter(p => p[side + '_id']) : all
      if (source === 'customerDetails' || source === 'supplierDetails') {
        return ofSide.map(p => {
          const code = this.partnerCode(p)
          return { ...this.option(code, p.name, p.code ? 'MST ' + p.code : ''), match: fold([code, p.name, p.code, ...(p.old_codes || [])].join(' ')) }
        })
      }
      if (source === 'itemGroups') {
        const warehouse = row.maKhoNhap || row.maKhoXuat
        const groups = all.filter(i => servesWarehouse(i, warehouse)).map(i => i.category).filter(Boolean)
        return Array.from(new Set(groups), code => this.option(code, (this.itemGroups.find(g => g.code === code) || {}).name || code))
      }
      if (source === 'items' && !this.lookup.all) return all.filter(i => this.matchesItem(row, i))
      if (['partners', 'customers', 'suppliers'].includes(source)) return ofSide
      if (source === 'contacts') {
        // People of the partner on this voucher first; everyone when the partner has none on file.
        const mst = (this.data.header.maSoThue || '').trim()
        const own = mst ? all.filter(c => c.partner === mst) : []
        return own.length ? own : all
      }
      return all
    },
    filledLines() {
      return this.lines.filter(populated).length
    },
    columnSums() {
      return columnTotals(this.lines, this.fields, this.scale)
    },
    hasTotals() {
      return this.fields.some(f => f[2] === 'money') && this.lines.filter(populated).length > 1
    },
    // Stock without a purchase invoice. With one, the CT03 findings below take its place.
    gap() {
      return this.tabs.includes('stockIn') ? stockGap(this.data, this.scale) : null
    },
    // CT03 on what a save would send. The server only checks from submit on, so a draft learns it from here.
    invoiceFindings() {
      if (!this.draft || !this.allowedTabs.includes('invoiceIn')) return []
      return invoiceCheck(storedDraft(this.draft, this.context.year).details)
    },
    invoiceHints() {
      return [...new Set(this.invoiceFindings.map(finding => finding.message))]
    },
    autoHint() {
      return { stockIn: 'Thành tiền và Thanh toán tự tính', stockOut: 'Thành tiền và Thanh toán tự tính',
        invoiceIn: 'Tiền thuế và Tổng tiền tự tính', invoiceOut: 'Tiền thuế và Tổng tiền tự tính' }[this.tab] || ''
    },
    entryCount() {
      return this.data.entries.filter(populated).length
    },
    hasOtherLines() {
      return Object.keys(sections).some((s) => s !== 'entries' && this.data[s].some(populated))
    },
    totals() {
      return summarize(this.data.entries, this.scale)
    },
    scale() {
      return this.data.currency === 'VND' ? 0 : 2
    },
    currencyCode() {
      return (this.data.currency || '').trim().toUpperCase() || 'VND'
    },
    foreign() {
      return this.currencyCode !== 'VND'
    },
    // Rate to VND as typed (25.450 or 25.450,5), as a plain decimal string; null until valid.
    rateValue() {
      const rate = parseAmount(this.data.rateInput, 4)
      return rate !== null && Number(rate) > 0 ? rate : null
    },
    vndTotal() {
      if (!this.foreign || !this.rateValue || this.totals.invalid) return ''
      let sum = 0
      for (const row of this.data.entries) {
        if (!populated(row)) continue
        sum += Math.round(Number(lineAmount(row, 2)) * Number(this.rateValue))
      }
      return moneyText(String(sum))
    },
    validDate() {
      return isoDate(this.draft.date)
    },
    dirty() {
      return !!this.draft && signature(this.draft) !== this.baseline
    },
    status() {
      if (this.busy) return 'Đang lưu…'
      if (this.dirty) return 'Có thay đổi'
      return this.data.savedAt
        ? 'Đã lưu lúc ' + this.localTime(this.data.savedAt)
        : this.draft.version
          ? 'Đã lưu'
          : 'Nháp mới'
    },
    accountCodes() {
      return new Set((this.catalogs.accounts || []).map((row) => row.code))
    }
  },
  watch: {
    bankKey(key) {
      if (key && !this.catalogs.partner_banks) this.fetchCatalog('partnerBanks', true)
    },
    stockDate(date) {
      if (date && date !== this.stock.date) this.loadStock(date)
      if (date) this.refreshCostReferences()
    }
  },
  async created() {
    // Values the helper filled, per line key and column; the user's own input is never overwritten.
    this.inFlight = new Map()
    this.droppedTax = new Map()
    // The catalog object whose item list is only the filtered batch of a warehouse lookup.
    this.partialItems = null
    this.auto = new Map()
    this.suggestions = new Map()
    registerWorkGuard(this.mayLeave)
    this.$store.dispatch('vouchers/loadKinds')
    this.$store.dispatch('vouchers/loadSetting', true)
    await this.load()
    if (this._isDestroyed) return
    this.applyRoute()
    this.fetchCatalog('accounts')
    this.fetchCatalog('payment_methods', true)
  },
  mounted() {
    window.addEventListener('beforeunload', this.beforeUnload)
    window.addEventListener('keydown', this.shortcut)
  },
  beforeDestroy() {
    this.clearCatalogs()
    releaseWorkGuard(this.mayLeave)
    window.removeEventListener('beforeunload', this.beforeUnload)
    window.removeEventListener('keydown', this.shortcut)
  },
  beforeRouteLeave(to, from, next) {
    this.mayLeave().then((ok) => next(ok || false))
  },
  beforeRouteUpdate(to, from, next) {
    this.mayLeave().then((ok) => {
      if (!ok) return next(false)
      next()
      this.$nextTick(this.applyRoute)
    })
  },
  methods: {
    taxDiff,
    populated,
    isLegacySection(section) {
      return section !== 'entries' && this.data && !this.allowedTabs.includes(section)
    },
    reorderEntry(fromIndex, toIndex) {
      moveEntryRow(this.data, fromIndex, toIndex)
      this.refreshAmounts()
    },
    defaultAllocationRole(tab) {
      return { invoiceIn: 'tax_deductible', invoiceOut: 'tax_output', assets: 'asset_cost', stockOut: 'cogs' }[tab] || 'goods'
    },
    openAllocations(tab, row, rowIndex) {
      ensureLineId(row)
      this.data.entries.forEach(entry => { if (populated(entry)) ensureLineId(entry) })
      const current = Array.isArray(row.allocations) && row.allocations.length
        ? row.allocations.map(item => ({ ...item }))
        : [{ entryId: '', role: this.defaultAllocationRole(tab), side: '', account: '', subjectId: '', currency: this.currencyCode, amount: '', baseAmount: '' }]
      this.allocationEditor = { tab, row, rowIndex, list: current }
    },
    addAllocationRow() {
      if (!this.allocationEditor) return
      const tab = this.allocationEditor.tab
      this.allocationEditor.list.push({
        entryId: '',
        role: this.defaultAllocationRole(tab),
        side: '',
        account: '',
        subjectId: '',
        currency: this.currencyCode,
        amount: '',
        baseAmount: ''
      })
    },
    autoDistributeAllocations() {
      if (!this.allocationEditor) return
      const { tab, row, list } = this.allocationEditor
      const validTargets = list.filter(item => item.entryId)
      if (!validTargets.length) return
      const totalKey = tab === 'stockIn' ? (row.thanhToan ? 'thanhToan' : 'thanhTien')
        : tab === 'stockOut' ? (row.thanhTienBan ? 'thanhTienBan' : 'thanhTien')
          : tab === 'assets' ? 'value' : 'tienHang'
      const totalParsed = parseAmount(row[totalKey], this.scale)
      if (totalParsed === null) return
      const entriesById = new Map(this.populatedEntries.map(e => [e.lineId || e.key, e]))
      const targets = validTargets.map(item => {
        const entry = entriesById.get(item.entryId)
        const base = entry ? lineAmount(entry, this.scale) : null
        return { id: item.entryId, base: base && Big(base).gt(0) ? base : '1' }
      })
      try {
        const parts = allocateLargestRemainder(totalParsed, targets, this.scale)
        const byId = new Map(parts.map(p => [p.id, p.amount]))
        for (const item of validTargets) {
          item.amount = byId.get(item.entryId) || '0'
          item.currency = this.currencyCode
          if (this.foreign && this.rateValue) {
            item.baseAmount = Big(item.amount).times(Big(this.rateValue)).round(0, Big.roundHalfUp).toFixed()
          }
        }
      } catch (err) {
        this.error = err.message || 'Không phân bổ được theo cơ sở hiện tại.'
      }
    },
    saveAllocationEditor() {
      if (!this.allocationEditor) return
      const { row, list } = this.allocationEditor
      const entriesById = new Map(this.populatedEntries.map(e => [e.lineId || e.key, e]))
      const cleaned = list.filter(item => item.entryId).map(item => {
        const entry = entriesById.get(item.entryId)
        return {
          entryId: item.entryId,
          role: item.role || 'goods',
          side: item.side || (entry && entry.debit ? 'debit' : 'credit'),
          account: item.account || (entry && (entry.debit || entry.credit)) || '',
          subjectId: item.subjectId || (entry && (entry.chiTietNo || entry.chiTietCo)) || '',
          currency: item.currency || this.currencyCode,
          // Held as plain numbers, the way the checks and the server read them.
          amount: parseAmount(item.amount, this.scale) || String(item.amount || '').trim(),
          baseAmount: parseAmount(item.baseAmount, 0) || String(item.baseAmount || '').trim()
        }
      })
      if (cleaned.length) this.$set(row, 'allocations', cleaned)
      else this.$delete(row, 'allocations')
      this.allocationEditor = null
    },
    changeKind() {
      this.tab = 'entries'
      this.keptTabs = []
      const kind = kindByName(this.data.kind, this.kinds)
      if (kind) this.$set(this.data, 'kindKey', kind.kind)
      if (!this.paymentManual) {
        const code = defaultPayment(this.data.kind, this.kinds)
        this.$set(this.data.header, 'hinhThucTT', code && resolvePaymentCode(code, this.catalogs.payment_methods))
      }
      this.fillAuthor()
    },
    // Vouchers without a partner start with the person who makes them as the person on the voucher (SPEC D2).
    async fillAuthor() {
      const header = this.data.header
      if (this.role !== 'none') {
        if (this.authorFilled && header.tenNguoiGiaoDich === this.authorFilled) this.$set(header, 'tenNguoiGiaoDich', '')
        this.authorFilled = ''
        return
      }
      const editor = this.draft
      if (editor.version || header.tenNguoiGiaoDich) return
      try { if (!profile.data) await loadProfile() } catch { return }
      const name = displayName(profile.data)
      if (editor !== this.draft || !name || header.tenNguoiGiaoDich || this.role !== 'none') return
      const clean = !this.dirty
      this.authorFilled = name
      this.$set(header, 'tenNguoiGiaoDich', name)
      if (clean) this.baseline = signature(this.draft)
    },
    answerBank(save) {
      this.$set(this.data.header, 'luuTaiKhoan', save ? 'true' : 'false')
      this.bankDeclined = save ? '' : this.bankKey
    },
    // A changed account or partner needs a new answer.
    forgetBankAnswer() {
      this.$delete(this.data.header, 'luuTaiKhoan')
      this.bankDeclined = ''
    },
    money(value) { return moneyText(value) },
    async loadStock(date) {
      if (!this.sameContext()) return
      this.stock = { date, rows: null }
      const wanted = this.stock
      const rows = []
      try {
        let page = 1
        let total
        do {
          const result = await request.get('/portal/inventory', { params: { from: date, to: date, page, size: 500 }, localErrors: true, preserveEditor: true })
          rows.push(...result.rows)
          total = result.total
          if (!result.rows.length) break
          page++
        } while (rows.length < total)
      } catch {
        // Without the figures the column stays empty; posting still checks the stock.
        if (this.stock === wanted) this.stock = { date: '', rows: null }
        return
      }
      if (this.stock === wanted) this.stock = { date, rows }
    },
    stockFor(row) {
      if (!this.stock.rows || !row.maVatTu || !row.maKhoXuat) return null
      const found = this.stock.rows.find(item => item.code === row.maVatTu && String(item.warehouse) === String(row.maKhoXuat))
      const rawQty = found && (found.available != null ? found.available : found.on_hand)
      const onHand = Big(rawQty || 0)
      const issued = this.issued.get(JSON.stringify([row.maKhoXuat, row.maVatTu]))
      const openingKnown = found && typeof found.openingKnown === 'boolean'
        ? found.openingKnown
        : Boolean(found && found.opening_qty !== null && found.opening_qty !== undefined)
      const result = {
        text: displayValue('quantity', onHand.toFixed()),
        undeclared: !openingKnown,
        short: issued && issued.gt(onHand) ? displayValue('quantity', issued.minus(onHand).toFixed()) : ''
      }
      if (openingKnown && onHand.eq(0)) result.confirmedZero = true
      return result
    },
    openQuickItem(row, rowIndex = 0, initialTerm = '') {
      if (!row || (this.tab !== 'stockIn' && this.tab !== 'stockOut')) return
      const isCode = /^[A-Za-z0-9._-]+$/.test(String(initialTerm || '').trim())
      const defaultAcc = row.tkNhap || row.tkXuat || '1561'
      const firstGroup = this.itemGroups[0]
      this.quickItem = {
        row,
        rowIndex,
        tab: this.tab,
        code: isCode ? String(initialTerm).trim() : '',
        name: isCode ? '' : String(initialTerm || '').trim(),
        groupId: groupCodeFor(row.maNhom, this.itemGroups) || (firstGroup ? (firstGroup.code || firstGroup.id) : ''),
        uom: row.dvt || '',
        account: defaultAcc,
        accountsText: defaultAcc,
        requestId: crypto.randomUUID(),
        busy: false,
        error: '',
        existing: null
      }
      if (!this.itemGroups.length) this.fetchCatalog('items', true)
    },
    syncQuickAccount() {
      if (!this.quickItem || !this.quickItem.account) return
      const current = String(this.quickItem.accountsText || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean)
      if (!current.includes(this.quickItem.account)) {
        this.quickItem.accountsText = [this.quickItem.account, ...current].join(', ')
      }
    },
    quickCreateFromLookup(term) {
      if (!this.lookup) return
      const { row } = this.lookup
      const rowIndex = Math.max(0, this.lines.indexOf(row))
      this.lookup = null
      this.openQuickItem(row, rowIndex, term)
    },
    applyQuickItemToRow(item, targetRow, rowIndex, targetTab) {
      if (!item || !targetRow) return
      const suffix = targetTab === 'stockIn' ? 'Nhap' : 'Xuat'
      const accountKey = 'tk' + suffix
      this.$set(targetRow, 'maVatTu', item.code)
      this.$set(targetRow, 'tenVatTu', item.name)
      this.$set(targetRow, 'dvt', item.uom || item.unit || '')
      if (item.groupId || item.category) this.$set(targetRow, 'maNhom', item.category)
      if ((!targetRow[accountKey] || (this.isAuto(targetRow, accountKey) && !holdsAccount(item, targetRow[accountKey]))) && item.account) {
        this.putAuto(targetRow, accountKey, item.account)
      }
      if (this.catalogs.items) {
        const mapped = {
          ...item,
          hint: [item.warehouse, item.category, item.account, item.unit, openingStatusText(item)].filter(Boolean).join(' · '),
          matchCode: fold(item.code),
          match: fold([item.code, item.name, item.unit, item.category, item.account, item.warehouse].join(' '))
        }
        const exists = this.catalogs.items.some(x => x.code === item.code && x.warehouse === item.warehouse)
        if (!exists) this.$set(this.catalogs, 'items', Object.freeze([mapped, ...this.catalogs.items]))
      }
      this.quickItem = null
      const qtyCol = this.fields.findIndex(f => f[0] === 'soLuong')
      if (qtyCol >= 0) this.focusCell(rowIndex, qtyCol)
    },
    useExistingQuickItem() {
      if (!this.quickItem || !this.quickItem.existing) return
      const { existing, row, rowIndex, tab } = this.quickItem
      this.applyQuickItemToRow(existing, row, rowIndex, tab)
    },
    async submitQuickItem() {
      const form = this.quickItem
      if (!form || form.busy) return
      const contextSnap = signature(this.context)
      const draftSnap = this.draft
      form.busy = true
      form.error = ''
      form.existing = null
      try {
        const created = await quickCreateItem({
          code: form.code,
          name: form.name,
          groupId: form.groupId,
          uom: form.uom,
          accounts: form.accountsText,
          requestId: form.requestId,
          groups: this.itemGroups
        })
        // WH04: ignore stale response if MST/year/draft changed while request was in flight.
        if (this._isDestroyed || signature(voucherContext()) !== contextSnap || this.draft !== draftSnap || !this.sameContext()) {
          this.quickItem = null
          return
        }
        this.applyQuickItemToRow(created, form.row, form.rowIndex, form.tab)
        if (this.$message && this.$message.success) this.$message.success('Đã thêm vật tư ' + created.code)
      } catch (e) {
        if (this._isDestroyed || signature(voucherContext()) !== contextSnap) return
        const status = e.response && e.response.status
        const data = (e.response && e.response.data) || {}
        if (status === 409 && data.code === 'item_exists') {
          form.error = data.message || 'Mã vật tư đã tồn tại trong đơn vị.'
          if (data.existing || data.item) form.existing = normalizeItem(data.existing || data.item, this.itemGroups)
        } else if (status === 403) {
          form.error = data.message || 'Bạn không có quyền thêm mới vật tư vào danh mục.'
        } else {
          form.error = data.message || (status >= 500 ? SERVER_ERROR_TEXT : e.message) || 'Chưa lưu được vật tư mới. Bản nháp vẫn được giữ nguyên.'
        }
      } finally {
        if (form) form.busy = false
      }
    },
    goodsRate(item) {
      if (item.rate !== null && item.rate !== undefined) return item.rate + '%'
      return item.code === '26' ? 'KCT' : 'KKKNT'
    },
    goodsItem(code) {
      return code ? (this.catalogs.taxableGoods || []).find(item => item.matchCode === fold(code)) : undefined
    },
    goodsName(row) {
      const item = this.goodsItem(row.hangHoaChiuThue)
      return item ? item.name : ''
    },
    chooseDeduction(key) {
      const value = this.deduction.total.toFixed()
      for (const row of this.data.entries) {
        const next = row.key === key ? value : ''
        if ((row.thueKhongKhauTru || '') !== next) this.$set(row, 'thueKhongKhauTru', next)
      }
    },
    // Recomputed from the invoices after every change.
    allocateDeduction() {
      for (const [row, value] of allocateTax(this.data, this.scale)) this.$set(row, 'thueKhongKhauTru', value)
      const lines = expenseLines(this.data)
      if (lines.length !== 1) return
      for (const row of this.data.stockIn) if (row.thueKhongKhauTru && !row.dongHachToan) this.$set(row, 'dongHachToan', String(lines[0].n))
    },
    // Stock and asset lines point at ledger lines by number.
    shiftLineLinks(position, step) {
      for (const [tab, key] of [['stockIn', 'dongHachToan'], ['stockOut', 'dongHachToan'], ['assets', 'entry']]) {
        for (const row of this.data[tab]) {
          const link = Number(row[key])
          if (link && (step < 0 ? link > position : link >= position)) this.$set(row, key, String(link + step))
        }
      }
    },
    dropTaxLine(action) {
      const row = action.rows[0]
      const index = this.data.entries.indexOf(row)
      const position = this.data.entries.filter(populated).indexOf(row) + 1
      this.droppedTax.set(action.code, { row: { ...row }, index })
      this.data.entries.splice(index, 1)
      if (!this.data.entries.length) this.data.entries.push(blankLine())
      this.shiftLineLinks(position, -1)
    },
    // Unmarking the invoice brings back the line that marking it removed.
    restoreTaxLine(action) {
      const kept = this.droppedTax.get(action.code)
      this.droppedTax.delete(action.code)
      const row = { ...kept.row }
      const index = Math.min(kept.index, this.data.entries.length)
      const position = this.data.entries.slice(0, index).filter(populated).length + 1
      this.shiftLineLinks(position, 1)
      this.data.entries.splice(index, 0, row)
      this.putAuto(row, 'amount', action.value)
    },
    detailLink(row, field) {
      if (field[2] !== 'details') return null
      const code = row[field[0] === 'chiTietNo' ? 'debit' : 'credit']
      const spec = this.detailSpec(code)
      if (spec.source !== 'accountDetails' || !spec.required || spec.pending || spec.error || (spec.items || []).length) return null
      return /^141/.test(code) ? { to: '/dm-nhan-vien', text: 'Thêm nhân viên' } : { to: '/dm-tai-khoan/quan-ly', text: 'Khai tài khoản chi tiết' }
    },
    setPayment(code) {
      this.paymentManual = true
      this.$set(this.data.header, 'hinhThucTT', code)
    },
    trimEmail() {
      if (this.data.header.email) this.data.header.email = this.data.header.email.trim()
    },
    headerInput(key) {
      const h = this.data.header
      if (key === 'soTaiKhoan' || key === 'maSoThue') this.forgetBankAnswer()
      if (key === 'tenNguoiGiaoDich') this.$set(h, 'maNguoiGiaoDich', '')
      if (key === 'tenDonVi') this.data.partner = h.tenDonVi
      if (['tenDonVi', 'maSoThue', 'khachHang', 'nhaCungCap'].includes(key)) this.syncPartner()
    },
    costRefKey(row) {
      const date = this.validDate || ''
      if (!row || !row.maKhoXuat || !row.maVatTu || !row.tkXuat || !date) return ''
      return [this.context.mst, this.context.year, String(row.maKhoXuat), String(row.maVatTu), String(row.tkXuat), date].join('|')
    },
    costRefFor(row) {
      if (this.tab !== 'stockOut' || !row || !row.maKhoXuat || !row.maVatTu || !this.validDate) return null
      if (!row.tkXuat) return { needAccount: true }
      const key = this.costRefKey(row)
      return this.costRefs[key] || null
    },
    async loadCostReference(row) {
      const key = this.costRefKey(row)
      if (!key || this.costRefs[key] || !this.sameContext()) return
      const ctxSnap = signature(this.context)
      const cache = this.costRefs
      this.$set(cache, key, { loading: true, data: null })
      try {
        const data = await fetchCostReference({
          warehouse: row.maKhoXuat,
          itemId: row.maVatTu,
          account: row.tkXuat,
          date: this.validDate
        })
        if (this._isDestroyed || cache !== this.costRefs || signature(voucherContext()) !== ctxSnap) return
        this.$set(cache, key, { loading: false, data })
      } catch {
        if (cache === this.costRefs) this.$delete(cache, key)
      }
    },
    refreshCostReferences() {
      if (!this.data || !Array.isArray(this.data.stockOut) || !this.validDate) return
      for (const row of this.data.stockOut) {
        if (row.maKhoXuat && row.maVatTu && row.tkXuat) this.loadCostReference(row)
      }
    },
    clearCatalogs() {
      this.reviewMeta = null
      this.reviewChecked = false
      this.catalogs = {}
      this.detailsCache = {}
      this.inFlight.clear()
      this.stock = { date: '', rows: null }
      this.costRefs = {}
      this.itemGroups = []
      this.lookup = null
    },
    sameContext() {
      if (!this._isDestroyed && signature(this.context) === signature(voucherContext())) return true
      this.clearCatalogs()
      this.error = 'Tài khoản, đơn vị hoặc năm làm việc đã thay đổi. Mở lại phiếu.'
      return false
    },
    option(code, name, hint = '') {
      return { code, name, hint, matchCode: fold(code), match: fold([code, name, hint].join(' ')) }
    },
    detailKey(code) { return signature([this.context.owner, this.context.mst, this.context.year, code]) },
    detailSpec(code) {
      if (!code) return { required: false }
      const acct = (this.catalogs.accounts || []).find(a => a.code === code)
      if (acct && typeof acct.requiresDetail === 'boolean') {
        if (!acct.requiresDetail) return { required: false }
        if (acct.detailSource === 'account_detail') {
          const cached = this.detailsCache[this.detailKey(code)] || { pending: true }
          return { ...cached, required: true, source: 'accountDetails' }
        }
      }
      const source = acct && acct.requiresDetail === true ? acct.detailSource : null
      if (source ? source === 'customer' : /^131/.test(code)) return { required: true, source: 'customerDetails', value: this.data.header.khachHang }
      if (source ? source === 'supplier' : /^331/.test(code)) return { required: true, source: 'supplierDetails', value: this.data.header.nhaCungCap }
      return this.detailsCache[this.detailKey(code)] || { pending: true }
    },
    needsDetails(code) {
      const spec = this.detailSpec(code)
      return spec.pending || spec.error || spec.source === 'accountDetails'
    },
    ensureDetails(code) {
      const spec = this.detailSpec(code)
      if (!spec.pending && !spec.error) return Promise.resolve(spec)
      const key = this.detailKey(code)
      if (this.inFlight.has(key)) return this.inFlight.get(key)
      if (!this.sameContext()) return Promise.resolve({ error: true })
      const cache = this.detailsCache
      this.$set(cache, key, { pending: true })
      const pending = request.get('/dm/accounts/details', { params: { code }, localErrors: true, preserveEditor: true })
        .then(result => {
          const items = (Array.isArray(result) ? result : result.items).map(i => this.option(i.ma_chitiet, i.ten_chitiet))
          return { required: !!items.length, source: 'accountDetails', items }
        }).catch(() => ({ error: true })).then(result => {
          if (cache !== this.detailsCache || !this.sameContext()) return { error: true }
          this.$set(cache, key, result)
          this.inFlight.delete(key)
          return result
        })
      this.inFlight.set(key, pending)
      return pending
    },
    putAuto(row, key, value) {
      this.$set(row, key, value)
      this.auto.set(row.key, { ...this.auto.get(row.key), [key]: value })
      this.autoTick++
    },
    detailConflict(row, key) { return this.conflicts.some(c => c.row === row && c.key === key) },
    propose(row, key, value) {
      if (this.detailConflict(row, key)) this.conflicts = this.conflicts.filter(c => c.row !== row || c.key !== key)
      if (!row[key] || this.isAuto(row, key)) {
        if ((row[key] || '') !== value) this.putAuto(row, key, value)
      } else if (row[key] !== value) this.conflicts.push({ row, key, value })
    },
    acceptChanges(row, key, clear = false) {
      this.conflicts = this.conflicts.filter(c => {
        if (row && (c.row !== row || c.key !== key)) return true
        this.putAuto(c.row, c.key, clear ? '' : c.value)
        return false
      })
    },
    syncAccount(row, side, changed = false) {
      const code = row[side]
      const spec = this.detailSpec(code)
      const key = side === 'debit' ? 'chiTietNo' : 'chiTietCo'
      if (changed || spec.source === 'customerDetails' || spec.source === 'supplierDetails') this.propose(row, key, spec.value || '')
      this.ensureDetails(code)
    },
    syncPartner() {
      for (const row of this.data.entries) {
        for (const side of ['debit', 'credit']) if (['customerDetails', 'supplierDetails'].includes(this.detailSpec(row[side]).source)) this.syncAccount(row, side)
      }
      for (const tab of this.invoiceTabs) {
        for (const row of this.data[tab].filter(populated)) this.invoicePartner(row, true)
      }
    },
    invoicePartner(row, changed = false) {
      if (changed || !row.nguoiMuaBan) this.propose(row, 'nguoiMuaBan', this.data.partner || '')
      if (changed || !row.maSoThue) this.propose(row, 'maSoThue', this.data.header.maSoThue || '')
    },
    invoiceActions() {
      return this.invoiceTabs.reduce((all, tab) => all.concat(syncTaxEntry(this.data, tab, this.scale, this.auto)), [])
    },
    applyTax(action) {
      if (action.type === 'drop') return this.dropTaxLine(action)
      if (action.type === 'add' && this.droppedTax.has(action.code)) return this.restoreTaxLine(action)
      let row = action.row
      if (action.type === 'add') {
        row = this.data.entries.find(r => !populated(r))
        if (!row) { row = blankLine(); this.data.entries.push(row) }
        this.$set(row, action.side, action.code)
        this.$set(row, action.opposite, action.account)
        this.syncAccount(row, action.opposite)
        this.ensureDetails(action.code)
      }
      this.putAuto(row, 'amount', action.value)
    },
    refreshAmounts() {
      if (this.tabs.includes('invoiceIn') && this.tabs.includes('stockIn')) {
        this.fillInvoice('invoiceIn', this.data.stockIn.filter(populated).map(r => r.thanhToan || r.thanhTien))
      }
      if (this.tabs.includes('invoiceOut') && this.tabs.includes('stockOut')) {
        const sold = this.data.stockOut.filter(r => populated(r) && r.thanhTienBan != null && String(r.thanhTienBan).trim())
        this.fillInvoice('invoiceOut', sold.map(r => r.thanhTienBan))
      }
      for (const action of this.invoiceActions()) {
        if (action.type === 'auto' || action.type === 'drop' || action.type === 'add' && this.droppedTax.has(action.code)) this.applyTax(action)
      }
      this.allocateDeduction()
    },
    fillInvoice(tab, amounts) {
      const invoice = this.data[tab][0]
      if (!amounts.length || !invoice || !populated(invoice) || (invoice.tienHang && !this.isAuto(invoice, 'tienHang'))) return
      const values = amounts.map(value => parseAmount(value, this.scale))
      if (values.some(v => v === null || Big(v).lt(0))) return
      this.putAuto(invoice, 'tienHang', moneyText(values.reduce((sum, v) => sum.plus(v), Big(0)).toFixed()))
      this.invoicePartner(invoice)
      for (const [k, v] of derive(tab, invoice, this.scale, this.auto)) this.$set(invoice, k, v)
    },
    itemFilters(row) { return [row.tkNhap || row.tkXuat, row.maKhoNhap || row.maKhoXuat, row.maNhom] },
    matchesItem(row, item) {
      const [account, warehouse, group] = this.itemFilters(row)
      return holdsAccount(item, account) && servesWarehouse(item, warehouse) && (!group || group === item.category)
    },
    fillItem(row, item) {
      const suffix = this.data.stockIn.includes(row) ? 'Nhap' : 'Xuat'
      const account = 'tk' + suffix
      const cardAccount = item.account || (Array.isArray(item.accounts) && item.accounts[0]) || ''
      if (!row[account] || (this.isAuto(row, account) && !holdsAccount(item, row[account]))) this.putAuto(row, account, cardAccount)
      const values = {
        maVatTu: item.code,
        tenVatTu: item.name,
        dvt: item.unit || item.uom,
        maNhom: item.category
      }
      if (item.warehouse) values['maKho' + suffix] = String(item.warehouse)
      for (const [k, v] of Object.entries(values)) this.$set(row, k, v || '')
    },
    async directItem(row, el) {
      const code = row.maVatTu
      const tab = this.tab
      if (!code || this.lookup) return
      await this.fetchCatalog('items', true)
      if (this.lookup || row.maVatTu !== code || this.tab !== tab || !this.lines.includes(row) || !this.sameContext()) return
      const [, warehouse, group] = this.itemFilters(row)
      const matches = (this.catalogs.items || []).filter(i => fold(i.code) === fold(code) &&
        servesWarehouse(i, warehouse) && (!group || group === i.category))
      if (matches.length === 1) this.fillItem(row, matches[0])
      else if (matches.length > 1) this.showLookup(row, 'maVatTu', 'items', el, code)
    },
    localTime(value) {
      return new Date(value).toLocaleString('vi-VN')
    },
    async load() {
      this.loading = true
      this.error = ''
      try {
        const [rows, units] = await Promise.all([
          readWork('vouchers'),
          request.get('/portal/access/units', { localErrors: true, preserveEditor: true })
        ])
        this.rows = rows.filter(row => !this.ofOtherYear(row))
        this.otherRows = rows.filter(row => this.ofOtherYear(row))
        const unit = units.find((r) => r.mst === this.context.mst) || {}
        this.unitName = unit.name || ''
        this.unitYears = String(unit.years || '').split(',')
      } catch {
        this.error = 'Chưa tải được danh sách nháp hoặc đơn vị.'
      } finally {
        this.loading = false
      }
    },
    inPeriod(rows) {
      const { from, to } = this.$route.query
      return rows.filter(row => (!from || row.date >= from) && (!to || row.date <= to))
    },
    // A draft belongs to the working year it was saved under, whatever date it carries. Without one it opens anywhere.
    ofOtherYear(row) { return Boolean(row.details.year) && String(row.details.year) !== this.context.year },
    hasYear(row) { return this.unitYears.includes(String(row.details.year)) },
    // The same switch as the year selector of the top bar, landing on the draft. The draft keeps its year.
    async openInYear(row) {
      if (!this.hasYear(row) || !await this.mayLeave()) return
      const next = this.$router.resolve({ path: '/portal/drafts', query: { id: row.id }})
      window.history.replaceState(window.history.state, '', next.href)
      setUnit(this.context.mst, String(row.details.year))
      window.location.reload()
    },
    applyRoute() {
      this.draft = null
      this.otherYearDraft = null
      const q = this.$route.query
      if (q.id) {
        const row = this.rows.find((r) => r.id === q.id)
        this.otherYearDraft = this.otherRows.find((r) => r.id === q.id) || null
        if (row) this.install(editDraft(row))
        else if (!this.otherYearDraft) this.error = 'Không tìm thấy bản nháp trong đơn vị và năm đã chọn.'
      } else if (this.routeKind || q.new || q.kind) { this.fresh(this.routeKind || (vouchers.find((v) => v[1].endsWith('/' + q.kind)) || vouchers[1])[0]) }
    },
    fresh(kind, date) {
      this.install(newDraft(kind, this.context.year, date))
      this.$nextTick(() => this.$refs.date && this.$refs.date.focus())
    },
    async loadReviewMeta(draftId) {
      if (!this.draft || this.draft.id !== draftId || !(this.draft.version > 0 || this.$route.query.id === draftId)) return
      this.reviewMeta = null
      this.reviewChecked = false
      const editor = this.draft
      const catalogs = this.catalogs
      try {
        const rows = await request.get('/portal/voucher-reviews', { localErrors: true, preserveEditor: true })
        if (editor === this.draft && catalogs === this.catalogs && this.draft && this.draft.id === draftId && this.sameContext()) {
          this.reviewMeta = rows.find(row => row.id === draftId) || null
          this.reviewChecked = true
        }
      } catch {
        // Numbering is optional while editing a saved draft.
      }
    },
    install(draft) {
      this.otherYearDraft = null
      this.reviewMeta = null
      this.reviewChecked = !draft.version
      this.authorFilled = ''
      this.bankDeclined = ''
      this.droppedTax.clear()
      this.stock = { date: '', rows: null }
      this.draft = draft
      this.loadReviewMeta(draft.id)
      this.baseline = signature(draft)
      this.tab = 'entries'
      this.mobileIndex = 0
      this.removed = null
      this.error = ''
      this.conflict = null
      this.inspectConflict = false
      this.lastAttempt = null
      this.expanded = draft.details.entries.some(row => ledgerDetails.some(([key]) => row[key]))
      this.auto.clear()
      this.suggestions.clear()
      this.issues = []
      this.conflicts = []
      this.paymentManual = !!draft.version
      if (!draft.version) this.changeKind()
      this.keptTabs = Object.keys(sections).filter(name => name !== 'entries' && draft.details[name].some(isPopulatedDraftLine))
      this.baseline = signature(draft)
      if (this.catalogs.accounts) {
        for (const row of this.data.entries) {
          for (const code of [row.debit, row.credit]) if (this.needsDetails(code)) this.ensureDetails(code)
        }
      }
      this.$nextTick(() => { if (this.$refs.transaction) this.$refs.transaction.open = true })
      this.repairGroupCodes()
    },
    // Drafts saved before the fix hold the group id. Show and send the group code; an unknown id is kept as it is.
    async repairGroupCodes() {
      const draft = this.draft
      const rows = [...(draft.details.stockIn || []), ...(draft.details.stockOut || [])].filter(row => isUuid(row.maNhom))
      if (!rows.length) return
      await this.fetchCatalog('items', true)
      if (this.draft !== draft) return
      const clean = !this.dirty
      for (const row of rows) {
        const code = groupCodeFor(row.maNhom, this.itemGroups)
        if (code) this.$set(row, 'maNhom', code)
      }
      if (clean) this.baseline = signature(this.draft)
    },
    async startNew() {
      if (await this.mayLeave()) this.fresh(this.routeKind || vouchers[1][0])
    },
    async openSaved(row) {
      if (this.routeKind) {
        this.$router.push({ path: '/portal/drafts', query: { id: row.id }})
        return
      }
      if (await this.mayLeave()) this.install(editDraft(row))
    },
    rowTotal(row) {
      const d = row.details
      const currency = d.currency || (d.invoice && d.invoice.currency) || 'VND'
      const entries = (d.entries || []).map((r) => ({
        ...r,
        amount: r.inputAmount === undefined ? moneyText(r.amount) : r.inputAmount
      }))
      if (!d.schemaVersion && currency === 'VND') {
        entries.forEach((line, i) => {
          line.originalAmount = d.entries[i].amount
        })
      }
      return summarize(entries, currency === 'VND' ? 0 : 2).total + ' (' + currency + ')'
    },
    beforeUnload(e) {
      if (this.dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    },
    async mayLeave() {
      if (this.busy || this.validating) return false
      if (!this.dirty) return true
      if (this.leaveDecision) return false
      return new Promise((resolve) => {
        this.leaveDecision = resolve
      })
    },
    async finishLeave(choice) {
      const resolve = this.leaveDecision
      if (!resolve) return
      this.leaveDecision = null
      if (choice === 'discard') this.baseline = signature(this.draft)
      resolve(choice === 'save' ? await this.save() : choice === 'discard')
    },
    async resumeSession() {
      if (this.authBusy) return
      this.authBusy = true
      this.authError = ''
      const session = this.$store.state.user.user.user
      try {
        await this.$store.dispatch('user/login', {
          username: this.username,
          password: this.password,
          mst: session.user.taxCode,
          financialYear: session.financialYear,
          expectedOwner: this.context.owner
        })
        this.expired = false
        this.password = ''
        await this.save()
      } catch {
        this.authError = 'Kiểm tra tài khoản đã mở bản nháp và mật khẩu.'
      } finally {
        this.authBusy = false
      }
    },
    focusIssue(issue) {
      const { tab, rowIndex, fieldKey, elementRef } = issue
      if (tab === 'header') {
        this.$refs.transaction.open = true
        const el = this.$refs[elementRef] || this.$el.querySelector('[data-header="' + fieldKey + '"]')
        if (el) el.focus()
        return
      }
      this.switchTab(tab)
      if (ledgerDetails.some(([k]) => k === fieldKey)) this.expanded = true
      this.focusCell(rowIndex || 0, this.fields.findIndex(f => f[0] === fieldKey))
    },
    // The server counts lines from 1 over the lines that were sent, so blank lines are skipped here too.
    serverIssue(raw, fallbackMessage) {
      if (!raw) return null
      const tab = raw.tab
      const line = raw.row || raw.line
      const field = raw.field
      const link = raw.link
      if (tab !== 'header' && !sections[tab]) return null
      let rowIndex = null
      if (tab === 'entries' && raw.entryId) {
        const found = this.data.entries.findIndex(r => (r.lineId || r.key) === raw.entryId)
        if (found >= 0) rowIndex = found
      }
      if (rowIndex === null && tab !== 'header' && line) {
        const sent = this.data[tab].map((row, i) => (populated(row) ? i : null)).filter(i => i !== null)
        rowIndex = sent[line - 1]
      }
      const fieldKey = field === 'thueKhongKhauTru' ? (tab === 'stockIn' ? 'thanhTien' : 'amount') : field
      const elementRef = tab === 'header' ? fieldKey : [tab, rowIndex, fieldKey].join('-')
      const sectionLabels = Object.fromEntries(Object.entries(sections).map(([k, [label]]) => [k, label]))
      let message = (raw.expected != null || raw.actual != null || raw.delta != null || raw.message)
        ? formatServerIssue(raw, sectionLabels)
        : fallbackMessage
      // CT03 sentences already state the figures.
      if (isInvoiceIssue(raw)) message = issueText(raw)
      return { server: true, tab, rowIndex, fieldKey, message, link, elementRef, code: raw.code, entryId: raw.entryId }
    },
    awaitingIssue(row) {
      return this.pendingInvoice && !String(row.soHoaDon || '').trim() && !String(row.ngayHoaDon || '').trim()
    },
    async validateForSubmit() {
      const errors = []
      const add = (tab, rowIndex, fieldKey, message) => {
        const field = tab === 'header' ? null : sections[tab][1].concat(ledgerDetails).find(f => f[0] === fieldKey)
        const fieldLabel = field ? field[1] : { tenDonVi: 'Tên đối tác', date: 'Ngày chứng từ', rateInput: 'Tỷ giá', email: 'Email', soTaiKhoan: 'Số tài khoản', nganHang: 'Ngân hàng' }[fieldKey]
        errors.push({ tab, rowIndex, fieldKey, fieldLabel, message, elementRef: tab === 'header' ? fieldKey : [tab, rowIndex, fieldKey].join('-') })
      }
      if (!this.validDate || this.validDate.slice(0, 4) !== this.context.year) add('header', 0, 'date', 'Nhập ngày hợp lệ trong năm làm việc')
      if (this.foreign && !this.rateValue) add('header', 0, 'rateInput', 'Tỷ giá phải lớn hơn 0')
      const email = (this.data.header.email || '').trim()
      if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) add('header', 0, 'email', 'Email không hợp lệ')
      if (!['tenDonVi', 'tenNguoiGiaoDich'].some(key => String(this.data.header[key] || '').trim())) {
        add('header', 0, 'tenDonVi', 'Nhập tên đối tác hoặc người giao dịch, khách lẻ thì ghi Khách lẻ')
      }
      for (const [key, max] of [['soTaiKhoan', 50], ['nganHang', 150]]) {
        if ((this.data.header[key] || '').length > max) add('header', 0, key, 'Tối đa ' + max + ' ký tự')
      }
      const codes = new Set()
      for (const row of this.data.entries) for (const side of ['debit', 'credit']) if (row[side]) codes.add(row[side])
      await this.fetchCatalog('accounts', true)
      const jobs = Array.from(codes).filter(this.needsDetails).map(this.ensureDetails)
      if (this.tabs.some(tab => tab.startsWith('stock') && this.data[tab].some(populated))) jobs.push(this.fetchCatalog('items', true))
      await Promise.all(jobs)
      if (!this.entryCount) add('entries', 0, 'debit', 'Cần ít nhất một dòng hạch toán')
      const accounts = new Map((this.catalogs.accounts || []).map(a => [a.code, a.active]))
      this.data.entries.forEach((row, i) => {
        if (!populated(row)) return
        const issue = (key, message) => add('entries', i, key, message)
        for (const [side, key] of [['debit', 'chiTietNo'], ['credit', 'chiTietCo']]) {
          const code = row[side]
          if (!accounts.get(code)) issue(side, 'Chọn tài khoản đang hoạt động')
          const spec = this.detailSpec(code)
          if (spec.pending || spec.error) issue(key, 'Không xác minh được chi tiết TK ' + code)
          else if (spec.required && !String(row[key] || '').trim()) issue(key, (/^141/.test(code) ? 'Chọn nhân viên cho TK ' : 'Bổ sung chi tiết TK ') + code)
        }
        const value = lineAmount(row, this.scale)
        if (value === null || !Big(value).gt(0)) issue('amount', 'Số tiền phải lớn hơn 0')
        for (const [key,, type] of ledgerDetails) if (type === 'date' && row[key] && !isoDate(row[key])) issue(key, 'Ngày không hợp lệ')
      })
      if (this.deduction) {
        const allocated = this.data.entries.concat(this.data.stockIn).reduce((sum, row) => sum.plus(row.thueKhongKhauTru || 0), Big(0))
        const marked = this.data.invoiceIn.findIndex(row => row.khongKhauTru === true)
        if (!allocated.eq(this.deduction.total)) add('invoiceIn', marked, 'khongKhauTru', 'Chọn dòng Nợ chi phí để cộng thuế không khấu trừ')
        this.data.stockIn.forEach((row, i) => {
          if (row.thueKhongKhauTru && !String(row.dongHachToan || '').trim()) add('stockIn', i, 'dongHachToan', 'Chọn dòng hạch toán để cộng thuế không khấu trừ')
        })
      }
      for (const tab of this.tabs) {
        if (tab === 'entries') continue
        this.data[tab].forEach((row, i) => {
          if (!populated(row)) return
          const issue = (key, message) => add(tab, i, key, message)
          const missing = key => !String(row[key] || '').trim()
          if (tab.startsWith('stock')) {
            const warehouse = tab === 'stockIn' ? 'maKhoNhap' : 'maKhoXuat'
            if (missing(warehouse)) issue(warehouse, 'Chọn kho')
            if (missing('maVatTu')) issue('maVatTu', 'Chọn vật tư')
            else if (isUuid(row.maNhom)) issue('maNhom', 'Chọn lại nhóm vật tư')
            else if (this.catalogs.items) {
              // An empty group is accepted as long as the code belongs to one group only.
              const cards = this.catalogs.items.filter(item => item.code === row.maVatTu && servesWarehouse(item, row[warehouse]) && (!row.maNhom || item.category === row.maNhom))
              const account = tab === 'stockIn' ? 'tkNhap' : 'tkXuat'
              if (!cards.length) issue('maVatTu', 'Mã vật tư không khớp kho và nhóm')
              else if (!row.maNhom && new Set(cards.map(item => item.category || '')).size > 1) issue('maNhom', 'Chọn Nhóm vật tư')
              else if (!cards.some(item => holdsAccount(item, row[account]))) issue(account, 'TK kho không thuộc vật tư đã chọn')
            }
            const qty = parseAmount(row.soLuong, 8)
            if (!qty || !Big(qty).gt(0)) issue('soLuong', 'Số lượng phải lớn hơn 0')
            const link = row.dongHachToan == null ? '' : String(row.dongHachToan).trim()
            if (link && (!/^\d+$/.test(link) || Number(link) < 1 || Number(link) > this.entryCount)) issue('dongHachToan', 'Chọn dòng hạch toán hợp lệ')
            if (tab === 'stockIn') {
              const total = parseAmount(row.thanhTien, this.scale)
              const price = parseAmount(row.donGiaBan, 8)
              if (total ? Big(total).lt(0) : !qty || !price || Big(price).lt(0)) issue('thanhTien', 'Nhập thành tiền không âm hoặc đơn giá')
            } else {
              for (const key of ['donGiaVon', 'donGiaBan', 'thanhTien', 'thanhTienBan']) {
                const value = parseAmount(row[key], key.startsWith('donGia') ? 8 : this.scale)
                if (value !== null && Big(value).lt(0)) issue(key, 'Số tiền không được âm')
              }
            }
          } else if (tab.startsWith('invoice')) {
            // G9: with "Chờ phát hành" on, a sales line may leave both the number and the date empty.
            const waits = tab === 'invoiceOut' && this.pendingInvoice
            const half = waits && missing('soHoaDon') !== missing('ngayHoaDon')
            if (half) issue(missing('soHoaDon') ? 'soHoaDon' : 'ngayHoaDon', 'Nhập cả số và ngày hóa đơn, hoặc để trống cả hai nếu chờ phát hành.')
            for (const key of this.awaitingIssue(row) && tab === 'invoiceOut' ? [] : ['soHoaDon', 'ngayHoaDon', 'maSoThue']) {
              if (half && missing(key) && key !== 'maSoThue') continue
              if (missing(key) || (key === 'ngayHoaDon' && !isoDate(row[key]))) issue(key, 'Cần thông tin hóa đơn hợp lệ để ghi sổ. Có thể lưu nháp chờ phát hành.')
            }
            if (taxRate(row.thueSuat) === null) issue('thueSuat', 'Thuế suất không hợp lệ')
          }
          for (const [key,, type] of sections[tab][1]) {
            if (row[key] && ['money', 'quantity'].includes(type) && parseAmount(row[key], type === 'money' ? this.scale : 8) === null) issue(key, 'Số không hợp lệ')
          }
        })
      }
      for (const finding of this.invoiceFindings.filter(f => f.severity === 'error')) {
        // A finding counts the lines that are sent; the blank ones are not.
        const sent = this.data[finding.tab].map((row, i) => (isPopulatedDraftLine(row) ? i : null)).filter(i => i !== null)
        add(finding.tab, sent[finding.row - 1], finding.field, finding.message)
      }
      return errors
    },
    deriveForReview() {
      for (const tab of this.tabs) {
        if (tab === 'entries' || tab === 'assets') continue
        for (const row of this.data[tab].filter(populated)) {
          for (const [key, value] of derive(tab, row, this.scale, this.auto)) this.$set(row, key, value)
        }
      }
      this.refreshAmounts()
    },
    async submitReview() {
      if (this.busy || this.validating || !this.sameContext()) return
      this.trimEmail()
      this.deriveForReview()
      this.error = ''
      this.validating = true
      await this.repairGroupCodes()
      const before = signature(this.draft)
      this.retryAction = 'submit'
      try { this.issues = await this.validateForSubmit() } finally { this.validating = false }
      if (!this.sameContext()) return
      if (before !== signature(this.draft)) { this.error = 'Phiếu đã thay đổi. Vui lòng kiểm tra và gửi lại.'; return }
      if (this.issues.length) return this.focusIssue(this.issues[0])
      const kind = vouchers.find(v => v[0] === this.data.kind)
      if (!kind) return
      if (!(await this.save())) {
        // The save was a step of sending: "Thử lại" sends again.
        this.retryAction = 'submit'
        return
      }
      const snapshot = storedDraft(this.draft, this.context.year)
      this.busy = true
      let sending = false
      try {
        const payload = snapshot.details
        const numberFields = ['voucherNumber', 'voucher_number', 'bookNumber', 'stt_gs', 'header_id']
        for (const key of [...numberFields, 'kindKey']) {
          delete payload[key]
          delete payload.header[key]
        }
        for (const [tab, [, fields]] of Object.entries(sections)) {
          // Keep legacy hidden rows in the draft only.
          if (!this.tabs.includes(tab)) {
            payload[tab] = []
            continue
          }
          payload[tab] = payload[tab].filter(isPopulatedDraftLine).map(line => {
            const body = { ...line }
            if (line.lineId || line.key) body.lineId = line.lineId || line.key
            for (const key of ['key', 'inputAmount', 'originalAmount', 'owner', 'mst', ...numberFields]) delete body[key]
            if (tab === 'invoiceIn' || tab === 'invoiceOut') body.thueSuat = serializeTaxRate(body.thueSuat)
            if (tab !== 'entries') {
              // storedDraft already made the numbers plain. Reading 1.234 (one and 234 thousandths) again would give 1234.
              const unread = fields.find(([field]) => body.inputValues && body.inputValues[field])
              if (unread) throw new Error('Kiểm tra ' + unread[1])
              delete body.inputValues
            }
            return body
          })
        }
        delete payload.savedAt
        delete payload.year
        payload.schemaVersion = 4
        payload.supportsAllocations = true
        payload.currency = this.currencyCode
        if (this.foreign) payload.rate = this.rateValue
        else delete payload.rate
        if (!this.sameContext()) return
        const body = { id: snapshot.id, kind: kind[1].split('/').pop(), day: snapshot.date, title: snapshot.title, payload }
        // H2: a returned voucher is sent again against the version that was returned.
        if (this.reviewMeta && this.reviewMeta.id === snapshot.id && this.reviewMeta.state === 'returned') body.version = this.reviewMeta.version
        sending = true
        const result = await resendOnce(() => request.post('/portal/voucher-reviews', body, { localErrors: true }))
        sending = false
        this.$store.commit('vouchers/warnings', { id: snapshot.id, list: (result && result.warnings) || [] })
        this.busy = false
        await this.$router.push({ path: '/portal/voucher-reviews', query: { id: snapshot.id }})
      } catch (e) {
        if (sending) await this.submitFailed(e, snapshot.id)
        else this.error = e.message || 'Chưa gửi được chứng từ.'
      } finally { this.busy = false }
    },
    async submitFailed(e, id) {
      if (noAnswer(e)) {
        this.error = 'Chưa nhận được phản hồi từ máy chủ. Bấm Gửi duyệt để gửi lại, phiếu không bị tạo hai lần.'
        return
      }
      const data = e.response.data || {}
      if (e.response.status === 409 && data.code === 'client_upgrade_required') {
        this.error = data.message || 'Phiên bản trình duyệt hiện tại chưa hỗ trợ đủ dữ liệu phân bổ nhiều đích. Tải lại trang để cập nhật, dữ liệu đang nhập vẫn được giữ.'
        return
      }
      this.error = plainMessage(data.message) || 'Chưa gửi được chứng từ.'
      if (data.code === 'version_conflict') return this.loadReviewMeta(id)
      const list = Array.isArray(data.issues) && data.issues.length ? data.issues : (data.errors || [])
      const issues = list.map(error => this.serverIssue(error, this.error)).filter(Boolean)
      if (!issues.length) return
      this.error = ''
      this.issues = issues
      this.retryAction = 'submit'
      this.busy = false
      this.$nextTick(() => this.focusIssue(issues[0]))
    },
    async saveNext() {
      const kind = this.data.kind
      const date = this.validDate ? this.draft.date : undefined
      if (await this.save()) this.fresh(kind, date)
    },
    async save() {
      if (this.busy || this.validating || !this.draft) return false
      if (!this.sameContext()) {
        this.error = 'Để lưu bản nháp, hãy dùng lại tài khoản, đơn vị và năm tài chính lúc lập phiếu.'
        return false
      }
      if (this.conflict) {
        this.error = 'Bản nháp đã được sửa ở nơi khác. Xem bản đã lưu hoặc lưu thay đổi thành bản nháp mới.'
        return false
      }
      this.trimEmail()
      const editing = this.draft
      const snapshot = JSON.parse(JSON.stringify(editing))
      const payload = storedDraft(snapshot, this.context.year)
      const previous = this.lastAttempt
      payload.details.savedAt = new Date().toISOString()
      this.busy = true
      this.error = ''
      try {
        let saved
        try {
          saved = await saveWork('vouchers', payload)
        } catch (e) {
          const code = e.response && e.response.data && e.response.data.code
          if (!e.response || e.response.status !== 409 || (code && code !== 'version_conflict')) {
            this.lastAttempt = payload
            throw e
          }
          const latest = (await readWork('vouchers')).find((r) => r.id === payload.id)
          if (!latest || !previous || !sameWrite(latest, previous)) {
            this.conflict = latest
            throw e
          }
          if (!this.sameContext()) return false
          saved = await saveWork('vouchers', { ...payload, version: latest.version })
        }
        if (!this.sameContext()) return false
        this.lastAttempt = null
        const header = snapshot.details.header
        if (header.maSoThue && header.soTaiKhoan && this.catalogs.partner_banks) this.$delete(this.catalogs, 'partner_banks')
        snapshot.version = saved.version
        snapshot.details.savedAt = saved.details.savedAt
        editing.version = saved.version
        if (saved.voucher_number) {
          snapshot.voucher_number = saved.voucher_number
          this.$set(editing, 'voucher_number', saved.voucher_number)
        }
        this.$set(editing.details, 'savedAt', saved.details.savedAt)
        this.baseline = signature(snapshot)
        this.issues = []
        this.rows = [saved, ...this.rows.filter((r) => r.id !== saved.id)]
        this.$store.dispatch('vouchers/loadCounts')
        this.$message.success('Đã lưu chứng từ nháp')
        return !this.dirty
      } catch (e) {
        if (e.response && e.response.status === 401) this.expired = true
        const data = (e.response && e.response.data) || {}
        this.retryAction = 'save'
        const serverIssues = Array.isArray(data.issues) && data.issues.length
          ? data.issues.map(item => this.serverIssue(item, data.message || '')).filter(Boolean)
          : []
        if (serverIssues.length) {
          this.issues = serverIssues
          this.$nextTick(() => this.focusIssue(serverIssues[0]))
        }
        this.error = this.conflict
          ? 'Bản nháp đã được sửa ở tab khác.'
          : e.response && e.response.status === 409 && data.code === 'client_upgrade_required'
            ? (data.message || 'Phiên bản trình duyệt hiện tại chưa hỗ trợ đủ dữ liệu phân bổ nhiều đích của chứng từ này. Tải lại trang để cập nhật.')
            : e.response && e.response.status === 401
              ? 'Phiên đã hết hạn. Đăng nhập lại cùng tài khoản rồi thử lưu.'
              : data.code && data.message
                ? plainMessage(data.message)
                : 'Chưa lưu được bản nháp. Nội dung đang nhập vẫn ở đây, bạn có thể thử lại.'
        return false
      } finally {
        this.busy = false
      }
    },
    async removeDraft() {
      const number = this.voucherNumber
      const message = number
        ? 'Số ' + number + ' sẽ bỏ trống, không dùng lại cho phiếu khác. Xóa bản nháp này?'
        : 'Nội dung bản nháp sẽ mất. Xóa bản nháp này?'
      try {
        await this.$confirm(message, 'Xóa nháp', { confirmButtonText: 'Xóa nháp', cancelButtonText: 'Giữ lại' })
      } catch { return }
      if (this.busy || !this.canDelete || !this.sameContext()) return
      const id = this.draft.id
      this.busy = true
      this.error = ''
      try {
        await removeWork('vouchers', this.draft)
        this.rows = this.rows.filter(row => row.id !== id)
        this.draft = null
        this.conflict = null
        this.$store.dispatch('vouchers/loadCounts')
        this.$message.success('Đã xóa chứng từ nháp')
      } catch (e) {
        this.error = e.response && e.response.status === 409
          ? 'Bản nháp đã được sửa ở nơi khác. Tải lại trang rồi xóa.'
          : 'Chưa xóa được bản nháp. Thử lại sau.'
      } finally {
        this.busy = false
      }
      if (!this.draft && this.$route.query.id === id) this.$router.replace('/portal/drafts')
    },
    copyConflict() {
      this.reviewMeta = null
      this.reviewChecked = true
      this.$delete(this.draft, 'voucher_number')
      this.draft.id = crypto.randomUUID()
      this.draft.version = 0
      this.conflict = null
      this.lastAttempt = null
      this.save()
    },
    replaceConflict() {
      this.$confirm('Mở bản đã lưu và bỏ các thay đổi đang nhập?', 'Mở bản nháp')
        .then(() => {
          if (!this.ofOtherYear(this.conflict)) return this.install(editDraft(this.conflict))
          // Saving it from here would move it into this year.
          this.otherYearDraft = this.conflict
          this.draft = null
          this.conflict = null
          this.error = ''
        })
        .catch(() => {})
    },
    shortcut(e) {
      if (e.isComposing || e.keyCode === 229) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && this.draft) {
        e.preventDefault()
        if (!this.lookup && !this.leaveDecision && !this.expired) this.save()
      }
    },
    switchTab(tab) {
      this.tab = tab
      this.mobileIndex = 0
      if (tab.startsWith('invoice')) this.fetchCatalog('taxableGoods', true)
    },
    isRightAligned(f) { return this.isNumeric(f) || f[0] === 'thueSuat' },
    isNumeric(f) {
      return ['money', 'quantity'].includes(f[2])
    },
    cellError(row, f) {
      if (f[0] === 'thueSuat' && taxRate(row.thueSuat) === null) return 'Thuế suất không hợp lệ'
      if (f[2] === 'details') {
        const spec = this.detailSpec(row[f[0] === 'chiTietNo' ? 'debit' : 'credit'])
        if (spec.error) return 'Chưa xác minh được chi tiết. F2 để thử lại'
        if (spec.required && !row[f[0]]) return 'Cần bổ sung ' + f[1]
      }
      if (!row[f[0]]) {
        return this.tab === 'entries' && ['debit', 'credit', 'amount'].includes(f[0]) && populated(row)
          ? 'Cần bổ sung ' + f[1]
          : ''
      }
      if (f[2] === 'accounts' && this.catalogs.accounts && !this.accountCodes.has(row[f[0]])) { return 'Tài khoản chưa có trong danh mục' }
      if (f[0] === 'amount' && lineAmount(row, this.scale) !== null) return ''
      if (this.isNumeric(f) && parseAmount(row[f[0]], f[2] === 'money' ? this.scale : 8) === null) { return 'Kiểm tra số tiền hoặc số lẻ' }
      if (f[2] === 'date' && !isoDate(row[f[0]])) return 'Ngày chưa hợp lệ'
      return ''
    },
    isAuto(row, key) {
      const memo = this.autoTick >= 0 && this.auto && this.auto.get(row.key)
      return Boolean(memo && memo[key] !== undefined && memo[key] === row[key] && row[key] !== '')
    },
    deriveRow(row) {
      this.applySuggestion(row)
      if (this.tab.startsWith('invoice') && populated(row)) this.invoicePartner(row)
      for (const [key, value] of derive(this.tab, row, this.scale, this.auto)) this.$set(row, key, value)
      this.refreshAmounts()
      this.autoTick++
    },
    rememberCell(row, f) { this.previousValue = row[f[0]] },
    formatCell(row, f, el) {
      if (['debit', 'credit'].includes(f[0])) this.syncAccount(row, f[0], row[f[0]] !== this.previousValue)
      if (f[0] === 'maVatTu' && (this.previousValue !== row.maVatTu || !row.tenVatTu)) this.directItem(row, el)
      if (this.tab === 'stockOut' && ['maKhoXuat', 'maVatTu', 'tkXuat'].includes(f[0])) this.loadCostReference(row)
      let val = row[f[0]]
      if (!val) return this.deriveRow(row)
      if (this.isNumeric(f)) {
        const expanded = expandAmount(val, f[2] === 'money' ? this.scale : 8)
        if (expanded !== val) this.$set(row, f[0], (val = expanded))
        const parsed = parseAmount(val, f[2] === 'money' ? this.scale : 8)
        if (parsed !== null) this.$set(row, f[0], moneyText(parsed))
      }
      if (f[2] === 'date' && isoDate(val)) this.$set(row, f[0], localDate(isoDate(val)))
      if (f[0] === 'hangHoaChiuThue' && val !== this.previousValue) {
        const item = this.goodsItem(val)
        if (item) this.$set(row, 'thueSuat', this.goodsRate(item))
      }
      this.deriveRow(row)
    },
    // Ctrl+D: the value of the same column one line above.
    copyAbove(el) {
      const i = Number(el.dataset.row)
      const f = this.fields[Number(el.dataset.cell)]
      if (!f || i < 1) return
      const above = this.lines[i - 1][f[0]]
      if (above === undefined || above === '') return
      this.$set(this.lines[i], f[0], above)
      if (['debit', 'credit'].includes(f[0])) this.syncAccount(this.lines[i], f[0], true)
      this.deriveRow(this.lines[i])
      this.$nextTick(() => el.select && el.select())
    },
    // A new line is offered what is already known: the memo of the line above or the voucher title,
    // the stock account and warehouse of the line above, the invoice date and partner of the voucher.
    // The values show as greyed suggestions and are written only when the user starts filling the line,
    // so an untouched new line stays empty and is not validated or saved.
    suggest(line) {
      const prev = this.lines[this.lines.length - 1]
      if (this.tab === 'entries') {
        const memo = (prev && prev.memo) || this.draft.title
        if (memo) line.memo = memo
      }
      for (const key of ['tkNhap', 'maKhoNhap', 'tkXuat', 'maKhoXuat', 'tkThueDauVao', 'tkThueDauRa', 'thueSuat']) {
        if (prev && prev[key] && this.fields.some(f => f[0] === key)) line[key] = prev[key]
      }
      if (this.tab === 'invoiceIn' || this.tab === 'invoiceOut') {
        // A date without a number is refused when sales invoices may be filled in later.
        if (this.validDate && !(this.tab === 'invoiceOut' && this.pendingInvoice)) line.ngayHoaDon = this.draft.date
        if (this.data.partner) line.nguoiMuaBan = this.data.partner
        if (this.data.header.maSoThue) line.maSoThue = this.data.header.maSoThue
      }
      return line
    },
    offered(row) {
      const s = { ...((this.suggestions && this.suggestions.get(row.key)) || {}) }
      // Any ledger line without its own memo is offered the voucher title.
      if (this.tab === 'entries' && !s.memo && this.draft.title) s.memo = this.draft.title
      return s
    },
    suggestion(row, f) {
      const s = this.autoTick >= 0 && this.offered(row)
      return s[f[0]] && !row[f[0]] ? s[f[0]] : null
    },
    applySuggestion(row) {
      const s = this.offered(row)
      if (!Object.keys(s).length || !populated(row)) return
      for (const [key, value] of Object.entries(s)) if (!row[key]) this.putAuto(row, key, value)
      this.suggestions.delete(row.key)
    },
    formatDate() {
      if (this.validDate) this.draft.date = localDate(this.validDate)
    },
    focusCell(i, c) {
      this.mobileIndex = i
      this.$nextTick(() => {
        const el = this.$el.querySelector('[data-row="' + i + '"][data-cell="' + c + '"]')
        if (el) {
          el.focus()
          // A filled cell is selected, so typing replaces it as in a spreadsheet.
          if (el.value && el.select) el.select()
        }
      })
    },
    addLine() {
      if (this.isLegacyTab) return
      const line = blankLine()
      const offered = this.suggest({})
      if (Object.keys(offered).length) this.suggestions.set(line.key, offered)
      this.lines.push(line)
      this.focusCell(this.lines.length - 1, 0)
    },
    drop(i) {
      this.removed = { row: this.lines.splice(i, 1)[0], i, tab: this.tab }
      if (!this.lines.length) this.lines.push(blankLine())
      this.refreshAmounts()
      this.focusCell(Math.min(i, this.lines.length - 1), 0)
    },
    undo() {
      const { i, row } = this.removed
      if (this.lines.length === 1 && !populated(this.lines[0])) this.lines.splice(0, 1)
      this.lines.splice(i, 0, row)
      this.refreshAmounts()
      this.removed = null
      this.focusCell(i, 0)
    },
    editorKey(e) {
      if (e.isComposing || e.keyCode === 229) return
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'd' && e.target.hasAttribute('data-cell')) {
        e.preventDefault()
        this.copyAbove(e.target)
        return
      }
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.key !== 'Enter' ||
        this.lookup ||
        this.leaveDecision ||
        this.expired
      ) { return }
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        this.saveNext()
        return
      }
      if (!e.target.matches('input:not([type=checkbox])')) return
      e.preventDefault()
      if (e.target.hasAttribute('data-cell')) {
        this.moveCell(e.target, e.shiftKey ? -1 : 1)
        return
      }
      if (!e.shiftKey) {
        const primary = this.$refs.transaction.querySelector('[data-header]')
        if (e.target === primary) return this.toLedger()
        if (e.target === (this.foreign ? this.$refs.rateInput : this.$refs.currency)) {
          if (this.data.partner || this.data.header.khachHang || this.data.header.nhaCungCap) return this.toLedger()
          this.$refs.transaction.open = true
          return primary.focus()
        }
      }
      const inputs = Array.from(this.$refs.form.querySelectorAll('input:not([type=checkbox]),select')).filter(
        (x) => !x.disabled && !x.closest('details:not([open])') && x.getClientRects().length
      )
      const next = inputs[inputs.indexOf(e.target) + (e.shiftKey ? -1 : 1)]
      if (next) next.focus()
    },
    toLedger() {
      this.switchTab('entries')
      this.focusCell(0, 0)
    },
    moveCell(el, step) {
      const i = Number(el.dataset.row)
      let c = Number(el.dataset.cell) + step
      if (this.tab === 'entries' && step > 0 && (c === 1 || c === 3)) {
        const row = this.lines[i]
        const side = this.fields[c - 1][0]
        this.syncAccount(row, side, row[side] !== this.previousValue)
        const spec = this.detailSpec(row[side])
        if (!spec.required || row[this.fields[c][0]]) c++
      }
      if (c >= 0 && c < this.fields.length) this.focusCell(i, c)
      else if (i + step >= 0 && i + step < this.lines.length) { this.focusCell(i + step, step > 0 ? 0 : this.fields.length - 1) } else if (step > 0 && populated(this.lines[i])) this.addLine()
      else if (step < 0 && i === 0) {
        const fields = Array.from(this.$refs.form.querySelectorAll('input:not([type=checkbox]):not([data-cell])'))
          .filter(input => !input.closest('details:not([open])') && input.getClientRects().length)
        if (fields.length) fields[fields.length - 1].focus()
      }
    },
    isLookup(source) {
      return Object.prototype.hasOwnProperty.call(this.lookupLabels, source)
    },
    lookupKey(e, row, key, source) {
      if (!this.isLookup(source) || e.isComposing || e.keyCode === 229) return
      if (e.key === 'F2' || (source === 'accounts' && e.key === ' ')) {
        e.preventDefault()
        this.showLookup(row, key, source, e.currentTarget)
      }
    },
    showLookup(row, key, source, el, term = '') {
      let code
      if (source === 'details') {
        code = row[key === 'chiTietNo' ? 'debit' : 'credit']
        if (!code) { this.error = 'Chọn tài khoản trước khi tra cứu chi tiết.'; return }
        source = this.detailSpec(code).source || 'accountDetails'
      }
      this.lookup = { row, key, source, el, term, code, all: false }
      this.loadLookup()
    },
    async loadLookup() {
      const lookup = this.lookup
      if (lookup.source === 'accountDetails') {
        this.lookupBusy = true
        this.lookupError = ''
        const result = await this.ensureDetails(lookup.code)
        if (lookup !== this.lookup) return
        this.lookupBusy = false
        if (result.error) this.lookupError = 'Chưa tải được chi tiết tài khoản.'
        return
      }
      if (lookup.source === 'items' && !lookup.all) {
        const warehouse = lookup.row && (lookup.row.maKhoNhap || lookup.row.maKhoXuat)
        if (warehouse) {
          this.lookupBusy = true
          this.lookupError = ''
          try {
            const params = { warehouse: String(warehouse) }
            if (this.validDate) params.date = this.validDate
            if (lookup.term) params.q = String(lookup.term).trim()
            const r = await request.get('/portal/items', { params, localErrors: true, preserveEditor: true })
            if (lookup !== this.lookup || !this.sameContext()) return
            if (Array.isArray(r && r.groups) && r.groups.length) this.itemGroups = r.groups
            const batch = Array.isArray(r) ? r : (r && (r.items || r.rows)) || []
            const mapped = batch.map(raw => {
              const norm = normalizeItem(raw, this.itemGroups)
              return {
                ...raw,
                ...norm,
                warehouse: norm.warehouse || String(warehouse),
                hint: [norm.warehouse || String(warehouse), norm.category, norm.account, norm.unit, openingStatusText(norm)].filter(Boolean).join(' · '),
                matchCode: fold(norm.code),
                match: fold([norm.code, norm.name, norm.unit, norm.category, norm.account, norm.warehouse || String(warehouse)].join(' '))
              }
            })
            this.$set(this.catalogs, 'items', Object.freeze(mapped))
            this.partialItems = this.catalogs
          } catch {
            if (lookup === this.lookup) this.lookupError = 'Chưa tải được danh mục vật tư theo kho.'
          } finally {
            if (lookup === this.lookup) this.lookupBusy = false
          }
          return
        }
      }
      return this.fetchCatalog(lookup.source)
    },
    catalogKey(source) {
      if (source === 'partnerBanks') return 'partner_banks'
      if (source === 'itemGroups') return 'items'
      return ['customers', 'suppliers', 'customerDetails', 'supplierDetails'].includes(source) ? 'partners' : source
    },
    async fetchCatalog(lookupSource, quiet) {
      if (!this.sameContext()) return
      const cache = this.catalogs
      const source = this.catalogKey(lookupSource)
      if (this.catalogs[source] && !(source === 'items' && this.partialItems === cache)) {
        if (!quiet) {
          this.lookupBusy = false
          this.lookupError = ''
        }
        return
      }
      if (!quiet) {
        this.lookupBusy = true
        this.lookupError = ''
      }
      try {
        let items = []
        if (source === 'bankNames') {
          items = banks.map(([code, name]) => ({ code, name }))
        } else if (source === 'accounts') {
          const r = await request.get('/dm/accounts', { localErrors: true, preserveEditor: true })
          items = r.items.map((a) => ({ code: a.sohieutk, name: a.ten_tk, active: a.trang_thai === 1, requiresDetail: a.requires_detail, detailSource: a.detail_source }))
        } else {
          let page = 1
          let total
          do {
            const r = await request.get('/portal/' + (source === 'taxableGoods' ? 'taxable_goods' : source), {
              // Deactivated accounts are needed too, so that typing one again is not offered as new.
              // Deactivated partners are not offered on vouchers (SPEC A5).
              params: { page, size: 500, ...{ partner_banks: { status: 'all' }, partners: { status: 'active' }}[source] },
              localErrors: true,
              preserveEditor: true
            })
            const batch = Array.isArray(r) ? r : (r && (r.rows || r.items)) || []
            if (source === 'items' && Array.isArray(r && r.groups) && r.groups.length) {
              this.itemGroups = r.groups
              if (this.quickItem && !this.quickItem.groupId && r.groups[0]) {
                this.quickItem.groupId = r.groups[0].code || r.groups[0].id || ''
              }
            }
            items.push(...batch)
            total = r && r.total != null ? r.total : batch.length
            if (!batch.length) break
            page++
          } while (items.length < total)
        }
        if (cache !== this.catalogs || !this.sameContext()) return
        if (source === 'partner_banks') items = items.map(a => ({ ...a, hint: (a.is_default === 'true' ? 'Mặc định · ' : '') + 'MST ' + a.partner }))
        if (source === 'partners') items = items.map(p => ({ ...p, hint: [p.partner_code, p.kind].filter(Boolean).join(', ') }))
        if (source === 'items') items = yearItems(items, this.context.year).map(raw => ({ ...raw, ...normalizeItem(raw, this.itemGroups), year: raw.year }))
        if (source === 'items') this.partialItems = null
        if (source === 'taxableGoods') items = items.map(item => ({ ...item, hint: this.goodsRate(item) }))
        this.$set(
          this.catalogs,
          source,
          Object.freeze(
            (source === 'currencies' && !items.some(c => c.code === 'VND') ? [{ code: 'VND', name: 'Đồng Việt Nam' }, ...items] : items).map((a) => ({
              ...a,
              hint: source === 'items'
                ? [a.warehouse, a.category, a.account, a.unit, typeof a.openingKnown === 'boolean' ? openingStatusText(a) : ''].filter(Boolean).join(' · ')
                : a.hint || a.unit || a.kind || a.warehouse || (a.partner ? 'MST ' + a.partner : ''),
              matchCode: fold(a.code),
              match: fold([a.code, a.name, a.unit, a.kind, a.partner, a.warehouse, a.category, a.account, a.partner_code, ...(a.old_codes || [])].join(' '))
            }))
          )
        )
        if (source === 'payment_methods' && this.draft && !this.draft.version && !this.paymentManual) {
          const clean = !this.dirty
          const code = defaultPayment(this.data.kind, this.kinds)
          if (code) this.$set(this.data.header, 'hinhThucTT', resolvePaymentCode(code, items))
          if (clean) this.baseline = signature(this.draft)
        }
      } catch {
        if (!quiet && this.lookup && this.catalogKey(this.lookup.source) === source) this.lookupError = 'Chưa tải được danh mục.'
      } finally {
        if (!quiet && (!this.lookup || this.catalogKey(this.lookup.source) === source)) this.lookupBusy = false
      }
    },
    // One partner has one code for both sides (SPEC 4). Vouchers hold that code, never the tax code.
    partnerCode(p) {
      return p.partner_code || p.customer_id || p.supplier_id || ''
    },
    // Choosing a partner for the voucher (recipient, customer, supplier, MST or name) fills the transaction
    // details from the partner record. It is an explicit choice, so the previous partner's details are replaced.
    // side is 'customer' or 'supplier' when the person chose from that field; otherwise it follows the partner and the voucher.
    // The side of a one-sided voucher or of the chosen field gets the code even when the partner does not have
    // that role yet: posting adds the role (SPEC B3).
    fillPartner(item, side) {
      const h = this.data.header
      const only = ['customer', 'supplier'].includes(this.role) ? side || this.role : ''
      const code = this.partnerCode(item)
      const values = { maSoThue: item.code, tenDonVi: item.name || item.code, diaChi: item.address, dienThoai: item.phone,
        email: item.email, soTaiKhoan: item.bank_account, nganHang: item.bank,
        khachHang: only === 'supplier' ? '' : only === 'customer' || side === 'customer' ? code : item.customer_id,
        nhaCungCap: only === 'customer' ? '' : only === 'supplier' || side === 'supplier' ? code : item.supplier_id }
      for (const [key, value] of Object.entries(values)) this.$set(h, key, value || '')
      this.forgetBankAnswer()
      this.data.partner = h.tenDonVi
      this.syncPartner()
      if (this.$refs.transaction) this.$refs.transaction.open = true
    },
    showAll() {
      this.lookup.all = true
      // The button goes away, so the keyboard goes back to the search box.
      this.$nextTick(() => this.$refs.lookup && this.$refs.lookup.focusSearch && this.$refs.lookup.focusSearch())
    },
    closeLookup(item) {
      if (!this.lookup) return
      const { row, key, source, el } = this.lookup
      if (item) {
        const partner = source === 'partners' || source === 'customers' || source === 'suppliers'
        if (partner && (row === this.data || row === this.data.header)) {
          if (row === this.data) this.$set(row, key, item.name || item.code)
          this.fillPartner(item, { customers: 'customer', suppliers: 'supplier' }[source])
        } else if (source === 'partnerBanks') {
          this.forgetBankAnswer()
          this.$set(row, 'soTaiKhoan', item.code)
          this.$set(row, 'nganHang', item.name || '')
        } else if (source === 'contacts') {
          this.$set(row, 'maNguoiGiaoDich', item.code || '')
          this.$set(row, 'tenNguoiGiaoDich', item.name || '')
        } else if (partner) {
          this.$set(row, key, key === 'maSoThue' ? item.code || item.name : item.name || item.code)
        } else {
          // Banks keep the full name, which is what invoices and bank statements print.
          this.$set(row, key, source === 'bankNames' ? item.name : item.code)
        }
        if (source === 'items') {
          this.fillItem(row, item)
        } else if (source === 'taxableGoods') {
          this.$set(row, 'thueSuat', this.goodsRate(item))
          this.deriveRow(row)
        } else if (source === 'accounts' && this.tab === 'entries') {
          this.syncAccount(row, key, true)
        }
      }
      this.lookup = null
      this.$nextTick(() => {
        if (item && row === this.data.header && ['partners', 'customers', 'suppliers'].includes(source)) return this.toLedger()
        el.focus()
        if (item && el.hasAttribute('data-cell')) this.moveCell(el, 1)
      })
    }
  }
}
</script>
<style scoped>
.identity { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 6px 20px 12px; color: var(--tb-muted); font-size: 13px; }
.voucher .numeric { text-align: right; font-variant-numeric: tabular-nums; }
.voucher .tb-notice button { margin: 4px; }
@media(min-width: 1200px) {
  .voucher .entry-panel .transaction-info .tb-form { grid-template-columns: repeat(4,minmax(0,1fr)); }
}
.voucher-heading-text {
  display: grid;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.voucher-heading-text > .tb-link {
  justify-self: start;
  padding: 0;
  font-size: 14px;
  line-height: 1.5;
}
.voucher-heading-text h1 {
  display: flex;
  align-items: center;
  gap: 12px;
  letter-spacing: normal;
  line-height: 1.25;
}
.voucher-heading-text p {
  margin: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.voucher-icon {
  background: var(--tb-action);
  color: white;
  border-radius: 9px;
  padding: 8px;
  font-size: 22px;
}
.voucher .entry-panel {
  overflow: visible;
}
.voucher .entry-panel details,
.section-tabs,
.mobile-lines {
  margin: 0 20px;
}
.voucher details {
  padding: 9px 0;
}
.voucher .keys {
  font-size: 13px;
  color: var(--tb-muted);
}
/* Section tabs: global brand tabs (.tb-tabbar in styles/portal.scss). */
.grid-head h2 { margin: 0; }
.grid-count { margin: 4px 0 0; font-size: 13px; color: var(--tb-muted); }
.grid-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}
.grid-toggle { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: var(--tb-ink); cursor: pointer; }
.voucher .grid-add, .undo-strip .tb-secondary { gap: 6px; }
.voucher .grid-add i, .undo-strip i { font-size: 15px; }
.keys-list {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 16px;
  margin: 10px 0 4px;
  max-width: 820px;
}
.keys-list dt { font-weight: 700; color: var(--tb-ink); white-space: nowrap; }
.keys-list dd { margin: 0; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
/* The row number and the remove button stay in view while the wide line table scrolls sideways. */
.voucher .grid-scroll .tb-grid tr > :first-child,
.voucher .grid-scroll .tb-grid tr > .row-action {
  position: sticky;
  z-index: 1;
  background: var(--tb-surface);
}
.voucher .grid-scroll .tb-grid tr > :first-child { left: 0; box-shadow: inset -1px 0 0 var(--tb-line); }
.voucher .grid-scroll .tb-grid tr > .row-action { right: 0; width: 56px; text-align: center; box-shadow: inset 1px 0 0 var(--tb-line); }
.voucher .grid-scroll .tb-grid thead tr > :first-child,
.voucher .grid-scroll .tb-grid thead tr > .row-action { background: var(--tb-grid-head); }
.voucher .grid-scroll .tb-grid tbody tr:focus-within > :first-child,
.voucher .grid-scroll .tb-grid tbody tr:focus-within > .row-action { background: var(--tb-tint); }
.voucher .row-drop {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid var(--tb-line);
  border-radius: var(--tb-radius);
  background: var(--tb-surface);
  color: var(--tb-muted);
  font-size: 16px;
  cursor: pointer;
}
.voucher .row-drop:hover { border-color: var(--tb-seal-text); color: var(--tb-seal-text); }
.voucher .tb-grid tfoot :is(th, td) {
  border-top: 3px double var(--tb-ink);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: var(--tb-surface);
}
.voucher .tb-grid tfoot .numeric { text-align: right; padding-right: 18px; }
.undo-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 10px 20px 0;
  padding: 8px 12px;
  border: 1px solid var(--tb-line);
  border-radius: var(--tb-radius);
  font-size: 14px;
}
.voucher .auto-cell { color: var(--tb-link); background: var(--tb-tint); }
.gap-note { display: block; color: var(--tb-seal-text); font-weight: 600; }
.voucher .entry-panel .tb-section {
  padding-bottom: 4px;
}
.voucher .save-bar {
  padding: 12px 20px;
  border-radius: 0 0 12px 12px;
}
.voucher .legacy {
  margin: 4px 16px 12px;
}
.voucher .entry-panel .tb-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr));
  align-items: start;
}
.voucher .entry-panel .tb-form label { line-height: 20px; }
.voucher .tb-form input,
.voucher .tb-form select,
.lookup-field label {
  min-width: 0;
  width: 100%;
}
.voucher .entry-panel .tb-form > * {
  min-width: 0;
}
.voucher .transaction-info {
  border: 1px solid var(--tb-line);
  border-radius: 8px;
  background: var(--tb-tint);
  padding: 0;
}
.voucher .transaction-info summary {
  padding: 11px 14px;
  width: 100%;
  color: var(--tb-link);
  font-weight: 600;
}
.voucher .transaction-info .tb-form { padding: 4px 14px 16px; }
.filled-note { margin-left: 12px; font-size: 13px; font-weight: 400; color: var(--tb-muted); }
.voucher .check-field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--tb-control-height);
  margin-top: 26px;
}
.voucher .entry-panel form > .issue { margin: 0 20px 12px; }
.voucher input[type='checkbox'] {
  width: auto;
}
.lookup-field button { width: var(--tb-control-height); height: var(--tb-control-height); padding: 0; }
.lookup-code { grid-column: 1 / -1; overflow-wrap: anywhere; }
.bank-ask {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}
.detail-link { display: block; font-size: 12px; }
.issue-link { display: block; }
.voucher .deduction label { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.voucher .stock-cell small { display: block; }
.alloc-editor { display: grid; gap: 10px; }
.alloc-row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1.2fr) repeat(2, minmax(0, 1fr)) auto; gap: 8px; align-items: center; }
.tb-dark .voucher .save-bar {
  background: var(--tb-tint);
}
.tb-dark .voucher .issue {
  color: #ffb7ab;
}
.tb-dark .voucher .keys {
  color: var(--tb-muted);
}
.voucher summary {
  cursor: pointer;
  width: fit-content;
  color: inherit;
}
.section-tabs,
.save-bar,
.cell {
  display: flex;
  align-items: center;
  gap: 6px;
}
.section-tabs {
  flex-wrap: wrap;
  margin-top: 16px;
}
.section-tabs [aria-pressed='true'] {
  background: var(--tb-action);
  color: white;
}
.lookup-field {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 6px;
}
.grid-scroll {
  overflow: auto;
}
.grid-scroll table {
  min-width: 100%;
}
.cell input {
  min-width: 0;
  flex: 1 1 8em;
  width: 8em;
}
.cell button { flex: none; }
@media (min-width: 681px) {
  .grid-scroll td:has([data-cell]) { min-width: 9.75em; }
  .grid-scroll td:has(.numeric) { min-width: 8em; }
  .grid-scroll td.ledger-memo { min-width: 180px; }
}
.grid-scroll {
  /* Margin, not padding: sticky cells stick to the padding edge and would let scrolled cells show beside them. */
  margin: 0 12px;
}
.grid-scroll td {
  vertical-align: top;
}
.voucher .grid-scroll th:first-child {
  width: 48px;
  white-space: nowrap;
}

.cell button {
  padding: 4px 6px;
}
.cell .numeric {
  text-align: right;
}
.voucher :focus-visible {
  outline: 2px solid var(--tb-focus);
  outline-offset: 1px;
}
.inline-issue {
  background: transparent;
  border: 0;
  text-align: left;
  font-size: 0.78em;
}
.invalid {
  border-color: #ac392f;
}
.issue {
  color: #a12b29;
}
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 1;
  background: var(--tb-panel, #fff);
  border-top: 1px solid var(--tb-line);
  padding: 12px 0;
  flex-wrap: wrap;
}
.save-bar div {
  margin-right: auto;
}
.save-bar [role='status'] {
  display: block;
  font-size: 0.88em;
}
.legacy {
  display: inline-block;
  margin-top: 12px;
}
.mobile-lines {
  display: none;
}
@media (min-width: 681px) {
  .voucher { padding-top: 20px; }
  .voucher .tb-heading { margin-bottom: 16px; }
  .voucher-heading-text { gap: 4px; }
  .voucher .entry-panel .tb-form { gap: 8px 14px; padding-block: 10px; }
  .voucher .entry-panel .tb-form label { gap: 4px; }
  .voucher .identity { margin-block: 4px 8px; }
  .voucher .transaction-info summary { padding-block: 8px; }
  .voucher .transaction-info .tb-form { padding-block: 2px 10px; }
  .voucher .check-field { margin-top: 24px; }
  .voucher .section-tabs { margin-top: 10px; }
  .voucher .grid-head { padding-top: 10px; }
  .voucher .keys { padding-block: 4px; }
  .voucher .grid-scroll .tb-grid :is(th, td) { padding-block: 5px; }
  .voucher .grid-scroll .tb-grid input:not([type='checkbox']) { min-height: 34px; padding-block: 5px; }
  .voucher .save-bar { padding-block: 8px; }
}
@media (max-width: 680px) {
  .mobile-lines {
    display: block;
  }
  .voucher .tb-grid tfoot { display: none; }
  .voucher .grid-scroll .tb-grid tr > :first-child,
  .voucher .grid-scroll .tb-grid tr > .row-action { position: static; box-shadow: none; }
  .keys-list { grid-template-columns: 1fr; }
  .grid-scroll table,
  .grid-scroll tbody,
  .grid-scroll tr.mobile-selected {
    display: block;
  }
  .grid-scroll thead,
  .grid-scroll tr {
    display: none;
  }
  .grid-scroll td,
  .grid-scroll th {
    display: block;
  }
  .grid-scroll td:before {
    content: attr(data-label);
    display: block;
  }
  .grid-scroll td,
  .grid-scroll th {
    text-align: left;
  }
  .save-bar {
    position: static;
  }
}
</style>
