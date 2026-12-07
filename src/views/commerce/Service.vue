<template>
  <main class="service">
    <nav><router-link to="/goi-dich-vu">Bảng giá TrustBook</router-link></nav>
    <h1>Gói dịch vụ và thanh toán</h1>
    <p v-if="error" role="alert">{{ error }}</p>
    <section v-if="noUnit && books.length" class="steps"><h2>Chọn đơn vị để bắt đầu</h2>
      <p>Bạn đã được cấp quyền vào {{ books.length }} đơn vị kế toán. Chọn một đơn vị để mở sổ và dùng các chức năng kế toán.</p>
      <router-link to="/portal/units" class="steps__go">Đến Đơn vị kế toán</router-link>
    </section>
    <section v-else-if="noUnit && loaded" class="steps" aria-labelledby="steps-title"><h2 id="steps-title">Ba bước để bắt đầu ghi sổ</h2>
      <p class="hint">Tài khoản chưa có đơn vị kế toán, nên các chức năng kế toán chưa mở. Làm lần lượt các bước sau.</p>
      <ol>
        <li v-for="(s, i) in steps" :key="s.key" :class="{ 'is-done': s.done, 'is-now': i === stepNow }" :aria-current="i === stepNow ? 'step' : null">
          <span class="steps__no">{{ i + 1 }}</span>
          <div><strong>{{ s.title }}</strong><span v-if="s.done" class="steps__done">Đã xong</span>
            <p v-if="i === stepNow">{{ s.hint }}</p>
            <button v-if="i === stepNow && s.action" type="button" class="steps__action" @click="s.action.run">{{ s.action.label }}</button>
          </div>
        </li>
      </ol>
      <p class="hint">Đơn vị đã dùng TrustBook? Nhờ quản trị đơn vị cấp quyền cho email này, hoặc mở liên kết trong thư mời.</p>
    </section>
    <section v-if="$route.query.invite"><h2>Lời mời tham gia không gian</h2>
      <button :disabled="busy" @click="accept">Nhận lời mời bằng tài khoản hiện tại</button>
    </section>
    <section><h2>Không gian làm việc</h2>
      <label v-if="spaces.length">Chọn không gian
        <select v-model="selected" @change="selectSpace"><option v-for="s in spaces" :key="s.id" :value="s.id">{{ s.name }}</option></select>
      </label>
      <form @submit.prevent="createSpace"><label>Tên không gian mới<input v-model.trim="name" required maxlength="150"></label>
        <button :disabled="busy">Tạo không gian</button></form>
    </section>
    <template v-if="space && details">
      <section><h2>{{ space.name }}</h2><p>{{ space.plan || 'Chưa có thuê bao' }} <span v-if="space.ends">· Hết hạn {{ date(space.ends) }}</span></p>
        <p v-if="!canBill">{{ space.role==='member' ? 'Kế toán đơn vị được giao' : 'Quyền xem thông tin dịch vụ' }}</p>
        <form v-if="canBill && !pending && offers.length" ref="orderForm" class="order" @submit.prevent="place">
          <h3>{{ space.plan ? 'Gia hạn cùng gói' : 'Đăng ký gói' }}</h3>
          <label>Gói<select v-model="plan" :disabled="!!space.plan"><option v-for="o in offers" :key="o.plan">{{ o.plan }}</option></select></label>
          <label>Chu kỳ<select v-model.number="months"><option v-for="m in [1,6,12]" :key="m" :value="m">{{ m }}</option></select></label>
          <template v-if="offer">
            <label>Bên mua<input v-model.trim="buyer" required maxlength="150"></label>
            <label>MST bên mua<input v-model.trim="taxCode" pattern="[0-9]{10}(-?[0-9]{3})?"></label>
            <button type="button" :disabled="busy || !taxCode" @click="lookup(false)">Tra cứu MST bên mua</button><span role="status">{{ buyerLookup }}</span>
            <label>Địa chỉ<input v-model.trim="address" required maxlength="300"></label>
            <label>Email hóa đơn<input v-model.trim="email" type="email" required maxlength="200"></label>
            <p>Giá gốc {{ money(price.gross) }} · Giảm {{ money(price.discount) }} · {{ offer.tax_label }} {{ money(price.tax) }}</p>
            <strong>Tổng thanh toán {{ money(price.total) }}</strong>
            <details><summary>Hợp đồng {{ offer.terms_version }}</summary><p class="terms">{{ offer.terms }}</p>
              <button type="button" @click="$refs.termsDialog.showModal()">Đọc hợp đồng toàn màn hình</button>
              <router-link :to="'/hop-dong/'+encodeURIComponent(offer.terms_version)" target="_blank">Mở hợp đồng ở trang riêng để in hoặc lưu</router-link></details>
            <dialog ref="termsDialog" class="contract-dialog"><h2>Hợp đồng {{ offer.terms_version }}</h2>
              <p>{{ buyer }} · {{ taxCode }} · {{ address }}</p><p>{{ plan }} · {{ months }} tháng · {{ money(price.total) }}</p>
              <p class="terms">{{ offer.terms }}</p><button type="button" @click="$refs.termsDialog.close()">Quay lại đơn hàng</button></dialog>
            <label class="check"><input v-model="consent" type="checkbox" required> Tôi có quyền đặt hàng và đồng ý với hợp đồng này.</label>
            <button :disabled="busy || !consent">Đồng ý và tạo đơn</button>
          </template>
        </form>
      </section>
      <section v-if="space.role!=='member' && details.quotes && details.quotes.length"><h2>Báo giá</h2>
        <quote-card v-for="q in details.quotes" :key="q.id" :quote="q" :units="details.units" :can-accept="canBill" :busy="busy" @accept="acceptQuote" />
      </section>
      <section v-if="space.role!=='member'"><h2>Đơn hàng</h2><button :disabled="busy" @click="reload">Kiểm tra trạng thái</button>
        <p v-if="!details.orders.length">Chưa có đơn hàng.</p>
        <article v-for="o in details.orders" :id="'order-'+o.id" :key="o.id"><h3>{{ orderTitle(o) }} · {{ money(o.total) }}</h3>
          <p v-if="o.effective_at">Hiệu lực từ {{ date(o.effective_at) }}</p>
          <p>{{ statuses[o.state] }} · {{ o.id }}</p>
          <p v-if="o.replaces">Thay thế đơn {{ o.replaces }}</p>
          <p>Bên mua {{ o.buyer_name }} · Đã phân bổ {{ money(o.allocated) }}</p>
          <p v-if="o.state!=='pending'">Mã chuyển khoản {{ o.transfer_code }}</p>
          <button v-if="o.state==='expired' && canBill && !pending" type="button" @click="recreate(o)">Tạo lại đơn</button>
          <template v-if="o.state==='pending'"><p>Chuyển {{ money(o.total-o.allocated) }} đến {{ o.beneficiary }}</p>
            <dl class="pay">
              <div><dt>Số tiền cần chuyển</dt><dd class="num">{{ money(o.total-o.allocated) }}<copy-button :value="o.total-o.allocated" label="số tiền" /></dd></div>
              <div><dt>Ngân hàng</dt><dd>{{ o.bank_name }}</dd></div>
              <div><dt>Chủ tài khoản</dt><dd>{{ o.beneficiary }}</dd></div>
              <div><dt>Số tài khoản</dt><dd class="mono">{{ o.bank_account }}<copy-button :value="o.bank_account" label="số tài khoản" /></dd></div>
              <div><dt>Nội dung chuyển khoản</dt><dd><strong class="mono">{{ o.transfer_code }}</strong><copy-button :value="o.transfer_code" label="nội dung chuyển khoản" /></dd></div>
              <div><dt>Hạn thanh toán</dt><dd>{{ date(o.expires) }}. <pay-countdown :expires="o.expires" /></dd></div>
            </dl>
            <p class="hint">Chỉ ghi đúng mã {{ o.transfer_code }} trong nội dung. Hệ thống tự nhận tiền khi ngân hàng báo về; bấm "Tôi đã chuyển khoản" chỉ để kiểm tra lại trạng thái.</p>
            <button type="button" @click="reload">Tôi đã chuyển khoản</button>
            <button v-if="canBill && gatewayEnabled" :disabled="busy" @click="gateway(o)">Thanh toán qua cổng</button>
            <button v-if="canBill && !o.allocated" :disabled="busy" @click="cancel(o)">Hủy đơn</button>
          </template>
          <p v-if="o.period_end">Kỳ dịch vụ {{ date(o.period_start) }} đến {{ date(o.period_end) }}</p>
          <p v-else-if="o.state==='paid'">Đã nhận thanh toán, đang khởi tạo quyền sử dụng. Theo dõi tại đây hoặc gửi yêu cầu hỗ trợ bên dưới kèm mã đơn.</p>
          <p v-if="o.invoice_state">Hóa đơn dịch vụ · {{ o.invoice_reference || (o.invoice_state==='error'?'Chờ xử lý lỗi phát hành':'Đang xử lý') }}
            <a v-if="o.lookup_url" :href="o.lookup_url" target="_blank" rel="noopener noreferrer">Tra cứu hóa đơn</a></p>
          <p v-for="a in (details.amendments || []).filter(a=>a.order_id===o.id)" :key="a.case_id">
            <a :href="a.lookup_url" target="_blank" rel="noopener noreferrer">Hóa đơn thay thế {{ a.reference }}</a> · Hóa đơn gốc {{ o.invoice_reference }}</p>
          <details><summary>Hợp đồng đã chấp thuận</summary><p>{{ o.terms_version }} · {{ date(o.accepted_at) }}</p><p class="terms">{{ o.terms }}</p><button type="button" @click="contract(o)">Tải hợp đồng đã chấp thuận</button>
            <router-link :to="'/hop-dong/'+encodeURIComponent(o.terms_version)" target="_blank">Mở phiên bản {{ o.terms_version }} ở trang riêng</router-link></details>
        </article>
        <h3 v-if="details.payments.length">Giao dịch</h3>
        <details v-if="details.notices && details.notices.length"><summary>Thông báo dịch vụ</summary>
          <p v-for="n in details.notices" :key="n.title+'-'+n.created_at">{{ n.title }} · {{ date(n.created_at) }} <button v-if="n.order_id" type="button" @click="goOrder(n.order_id)">Xem đơn liên quan</button></p></details>
        <div v-if="details.payments.length" class="payments">
          <table>
            <thead><tr><th scope="col">Mã nguồn</th><th scope="col">Số tiền</th><th scope="col">Giờ tại nguồn</th><th scope="col">Giờ nhận</th><th scope="col">Phương thức</th><th scope="col">Nội dung</th><th scope="col">Trạng thái</th><th scope="col">Đơn</th><th scope="col"><span class="sr-only">Tra soát</span></th></tr></thead>
            <tbody>
              <tr v-for="p in details.payments" :key="p.source + p.reference">
                <td class="mono">{{ p.reference }}</td>
                <td class="num">{{ money(p.amount) }}</td>
                <td>{{ date(p.source_at) }}</td>
                <td>{{ date(p.received_at) }}</td>
                <td>{{ payMethods[p.source] || p.source }}</td>
                <td>{{ p.memo }}</td>
                <td>{{ p.state==='allocated' ? 'Đã phân bổ ' + money(p.allocated) : p.state==='refund' ? 'Sẽ hoàn lại cho người chuyển' : 'Cần đối soát' + (p.reason ? ': ' + p.reason : '') }}</td>
                <td class="mono">{{ p.transfer_code }}</td>
                <td><button v-if="canBill" type="button" @click="reconcile(p)">Tra soát</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <details v-if="canBill" ref="supportBox"><summary>Yêu cầu hỗ trợ dịch vụ</summary>
          <form class="order" @submit.prevent="support"><label>Loại yêu cầu<select v-model="caseType"><option value="reconcile">Đối soát</option><option value="change">Đổi gói</option><option value="refund">Hoàn tiền</option><option value="invoice">Điều chỉnh hóa đơn</option><option value="handover">Bàn giao khách</option><option v-if="space.role==='owner' && expired" value="retention">Yêu cầu xử lý dữ liệu sau hết hạn</option></select></label>
          <label v-if="caseType==='invoice'">Hóa đơn cần điều chỉnh<select v-model="invoiceOrder" required>
            <option v-for="o in details.orders.filter(o=>o.invoice_state==='issued')" :key="o.id" :value="o.id">{{ o.invoice_reference }} · {{ o.transfer_code }}</option></select></label>
          <label>Email liên hệ<input v-model.trim="caseEmail" type="email" required></label><label>Nội dung và mã tham chiếu<input v-model.trim="caseText" required maxlength="1500"></label><button :disabled="busy">Gửi yêu cầu</button></form>
          <article v-for="c in details.cases" :key="c.id"><p>{{ c.description }} · {{ c.id }} · {{ {open:'Đã tiếp nhận',working:'Đang xử lý',resolved:'Đã xử lý'}[c.state] }}</p>
            <ol><li>Tiếp nhận · {{ date(c.created_at) }}</li><li v-for="(event,i) in JSON.parse(c.timeline)" :key="i">{{ date(event.at) }} · {{ event.actor }} · {{ event.note }}</li></ol>
            <form @submit.prevent="updateCase(c)"><label>Ghi chú xử lý<input v-model.trim="caseNotes[c.id]" required maxlength="1000"></label>
              <button :disabled="busy">{{ {open:'Nhận xử lý',working:'Hoàn tất xử lý',resolved:'Mở lại'}[c.state] }}</button></form></article></details>
      </section>
      <section v-if="space.plan"><h2>Thiết lập đơn vị và vào sổ</h2>
        <template v-if="details.usage">
          <usage-meter label="Đơn vị kế toán" :used="Number(details.usage.units)" :limit="Number(details.usage.unitLimit)" />
          <usage-meter label="Người dùng và lời mời đang mở" :used="Number(details.usage.seats)" :limit="Number(details.usage.seatLimit)" />
          <button v-if="canBill && nearLimit" type="button" @click="requestUpgrade">Yêu cầu nâng gói</button>
        </template>
        <p v-else>{{ details.units.length }} / {{ space.unit_limit }} đơn vị</p>
        <p v-if="space.plan==='Pro'">Tổng số phiếu mua đã ghi sổ tại {{ details.units.length }} đơn vị hiển thị · {{ postedCount }}</p>
        <p v-for="u in space.plan==='Pro'?details.units:[]" :key="'progress-'+u.mst">{{ u.name }} · {{ structures[u.structure] || 'Doanh nghiệp' }} <span v-if="u.parent_mst">· Cấp trên {{ u.parent_mst }}</span> · {{ u.posted }} phiếu mua hàng đã ghi sổ</p>
        <details v-if="space.role==='owner' && !expired && details.units.length<space.unit_limit" ref="newBookBox"><summary>Mở sổ cho đơn vị mới</summary>
          <form class="order" @submit.prevent="applyBook">
            <label>Tên đơn vị mới<input v-model.trim="newBook.name" required maxlength="150"></label>
            <label>MST đơn vị mới<input v-model.trim="newBook.mst" required pattern="[0-9]{10}(-?[0-9]{3})?"></label>
            <button type="button" :disabled="busy || !newBook.mst" @click="lookup(true)">Tra cứu MST đơn vị</button><span role="status">{{ unitLookup }}</span>
            <label>Địa chỉ đơn vị<input v-model.trim="newBook.address" maxlength="300"></label>
            <label>Email đơn vị<input v-model.trim="newBook.email" type="email" required></label>
            <label>Ngày bắt đầu hạch toán<input v-model="newBook.opened" type="date" required></label>
            <label>Loại hình đơn vị mới<select v-model="mode"><option v-for="s in modes" :key="s.mode" :value="s.mode">{{ s.audience }}</option></select></label>
            <label class="check"><input v-model="newBook.authorized" required type="checkbox"> Tôi có quyền đại diện hoặc được khách hàng ủy quyền mở sổ.</label>
            <button type="button" :disabled="busy" @click="saveSetup">Lưu để tiếp tục sau</button>
            <span v-if="draftVersion" role="status">Đã lưu bản nháp thiết lập · phiên bản {{ draftVersion }}</span>
            <button :disabled="busy">Gửi yêu cầu xác minh và mở sổ</button>
          </form></details>
        <p v-for="r in details.requests" :key="r.id">{{ r.name }} · {{ r.mst }} <span v-if="r.address">· {{ r.address }}</span> · {{ {pending:'Chờ xác minh',approved:'Đã mở sổ',declined:'Yêu cầu chưa được duyệt'}[r.status] }} · {{ r.id }}</p>
        <button v-for="u in details.units.filter(x=>books.some(b=>b.mst===x.mst))" :key="u.mst" @click="openBook(u)">{{ u.name }} · Mở sổ{{ u.read_only ? ' (chỉ đọc)' : '' }}</button>
        <router-link v-for="u in details.units.filter(x=>x.mode!=='household')" :key="'buy-'+u.mst" :to="{path:'/mua-hang/nhap-kho',query:{mst:u.mst}}">{{ u.name }} · Mua hàng và công nợ </router-link>
        <details v-if="managedBooks.length && !expired"><summary>Phân công và kỳ kế toán</summary>
          <form class="order" @submit.prevent="assignBook">
            <label>Đơn vị quản trị<select v-model="taskUnit" required><option v-for="u in managedBooks" :key="u.mst" :value="u.mst">{{ u.name }}</option></select></label>
            <label>Kỳ làm việc<input v-model="taskMonth" type="month" required></label>
            <template v-if="taskUnit && details.units.find(u=>u.mst===taskUnit && u.mode!=='household')">
              <label>Email thành viên đơn vị<input v-model.trim="taskEmail" type="email"></label>
              <label class="check"><input v-model="reviewer" type="checkbox"> Được duyệt và ghi sổ chứng từ của người khác</label>
              <button :disabled="busy">Lưu phân công</button></template>
            <div><button type="button" :disabled="busy || !taskUnit || !taskMonth" @click="lockPeriod(true)">Khóa kỳ</button>
              <button type="button" :disabled="busy || !taskUnit || !taskMonth" @click="lockPeriod(false)">Mở kỳ</button></div>
          </form></details>
        <button v-for="u in details.units.filter(x=>books.some(b=>b.mst===x.mst && b.role==='manager'))" :key="'export-'+u.mst" :disabled="busy" @click="exportBook(u)">Xuất dữ liệu {{ u.name }}</button>
        <form v-if="space.role==='owner' && !expired && details.units.length<space.unit_limit" class="order" @submit.prevent="setup">
          <router-link to="/portal/units">Quản lý hoặc tạo đơn vị kế toán</router-link>
          <label>Đơn vị đang quản trị<select v-model="mst" required><option disabled value="">Chọn đơn vị</option><option v-for="b in books.filter(b=>b.role==='manager')" :key="b.mst" :value="b.mst">{{ b.name }} · {{ b.mst }}</option></select></label>
          <label>Ngày mở sổ<input v-model="opened" required type="date"></label>
          <template v-if="space.plan==='Pro'"><label>Cấu trúc tổ chức<select v-model="structure"><option v-for="(label,key) in structures" :key="key" :value="key">{{ label }}</option></select></label>
            <label v-if="['subsidiary','branch'].includes(structure)">Đơn vị cấp trên<select v-model="parent" required><option v-for="u in details.units.filter(u=>u.structure!=='branch')" :key="u.mst" :value="u.mst">{{ u.name }}</option></select></label></template>
          <label>Loại hình<select v-model="mode"><option v-for="s in modes" :key="s.mode" :value="s.mode">{{ s.audience }}</option></select></label>
          <label v-if="space.plan==='Partner'" class="check"><input v-model="authority" type="checkbox" required> Đại lý được khách hàng ủy quyền</label>
          <button :disabled="busy">Gắn đơn vị vào gói</button>
        </form>
        <form v-if="space.role==='owner' && !expired" class="order" @submit.prevent="invite">
          <h3>Mời thành viên</h3><label>Email người nhận<input v-model.trim="inviteEmail" required type="email"></label>
          <label>Quyền được mời<select v-model="inviteRole"><option value="member">Kế toán đơn vị</option><option value="billing">Quản lý thanh toán</option><option value="viewer">Xem hóa đơn</option></select></label>
          <label v-if="inviteRole==='member'">Đơn vị được giao<select v-model="inviteUnit" required><option v-for="u in details.units" :key="u.mst" :value="u.mst">{{ u.name }}</option></select></label>
          <button :disabled="busy">Tạo lời mời</button><label v-if="inviteLink">Liên kết gửi cho người được mời<input readonly :value="inviteLink"></label>
        </form>
      </section>
    </template>
  </main>
</template>
<script>
import request from '@/utils/request'
import { setUnit, unassigned } from '@/utils/work-unit'
import { money, quote, solutions } from './offers'
import CopyButton from './billing/CopyButton'
import PayCountdown from './billing/PayCountdown'
import UsageMeter from './billing/UsageMeter'
import QuoteCard from './billing/QuoteCard'
import { usageLevel } from './billing/rules'
const local = { localErrors: true }
export default {
  components: { CopyButton, PayCountdown, UsageMeter, QuoteCard },
  data() { return { busy:false, error:'', loaded:false, noUnit:unassigned(), spaces:[], selected:this.$route.query.workspace || '', name:'', details:null, offers:[], books:[],
    plan:this.$route.query.plan || 'Basic', months:[1,6,12].includes(Number(this.$route.query.months))?Number(this.$route.query.months):1,
    buyer:'',taxCode:'',address:'',email:'',consent:false,requestId:null,mst:'',opened:'',mode:'',authority:false,
    inviteRole:'member',inviteUnit:'',inviteEmail:'',inviteLink:'',
    draftVersion:0,newBook:{name:'',mst:'',email:'',opened:'',address:'',authorized:false},
    gatewayEnabled:false,buyerLookup:'',unitLookup:'',
    invoiceOrder:'',caseType:'reconcile',caseEmail:'',caseNotes:{},caseText:'',
    taskUnit:'',taskMonth:'',taskEmail:'',reviewer:false,
    structure:'company',parent:'',structures:{company:'Doanh nghiệp lớn',group:'Công ty mẹ tập đoàn',subsidiary:'Công ty con',branch:'Chi nhánh'},
    statuses:{ pending:'Chờ thanh toán',paid:'Đã thanh toán',expired:'Đơn hết hạn',cancelled:'Đã hủy' },
    payMethods:{ bank:'Chuyển khoản', gateway:'Cổng thanh toán', 'uat-bank-manual':'Chuyển khoản (thử)', 'uat-gateway':'Cổng thanh toán (thử)' } } },
  computed:{
    postedCount(){return this.details.units.reduce((total,unit)=>total+Number(unit.posted),0)},
    nearLimit(){const u=this.details && this.details.usage
      return Boolean(u) && [usageLevel(Number(u.units),Number(u.unitLimit)),usageLevel(Number(u.seats),Number(u.seatLimit))].some(l=>l!=='is-ok')},
    space() { return this.spaces.find(s=>s.id===this.selected) },
    // Shown only to a buyer without any accounting unit; the first unfinished step is the current one.
    steps() {
      const s=this.space, d=this.details
      const active=Boolean(s && s.plan && !this.expired)
      const order=d && d.orders.find(o=>o.state==='pending')
      const pendingBook=d && (d.requests || []).find(r=>r.status==='pending')
      const declined=d && (d.requests || []).find(r=>r.status==='declined')
      return [
        { key:'space', title:'Tạo không gian làm việc', done:this.spaces.length>0,
          hint:'Đặt tên cho không gian ở mục Không gian làm việc bên dưới. Gói dịch vụ và các đơn vị kế toán thuộc về không gian này.' },
        { key:'plan', title:'Đăng ký gói và thanh toán', done:active,
          hint:order ? 'Đơn '+order.transfer_code+' đang chờ thanh toán. Chuyển khoản đúng số tiền và nội dung ở mục Đơn hàng. Gói có hiệu lực khi TrustBook nhận đủ tiền.'
            : s && s.role!=='owner' && s.role!=='billing' ? 'Chủ không gian cần đăng ký gói.' : 'Chọn gói, chu kỳ, điền thông tin bên mua rồi tạo đơn.',
          action:order ? { label:'Xem thông tin chuyển khoản', run:()=>this.goOrder(order.id) } : null },
        { key:'book', title:'Mở sổ cho đơn vị kế toán', done:false,
          hint:pendingBook ? 'Yêu cầu mở sổ cho '+pendingBook.name+' ('+pendingBook.mst+') đang chờ TrustBook xác minh. Khi được duyệt, đơn vị hiện ở trang Đơn vị kế toán.'
            : declined ? 'Yêu cầu trước chưa được duyệt. Kiểm tra lại thông tin rồi gửi yêu cầu mới.'
            : 'Điền tên và mã số thuế thật của đơn vị ở mục Mở sổ cho đơn vị mới. TrustBook xác minh rồi mở sổ, bạn là quản trị đơn vị.',
          action:!pendingBook && s && s.role==='owner' && active ? { label:'Mở biểu mẫu mở sổ', run:this.openNewBook } : null }
      ]
    },
    stepNow() { const i=this.steps.findIndex(s=>!s.done); return i<0 ? this.steps.length-1 : i },
    managedBooks(){return this.details?this.details.units.filter(u=>this.books.some(b=>b.mst===u.mst && b.role==='manager')):[]},
    canBill() { return this.space && ['owner','billing'].includes(this.space.role) },
    pending() { return this.details && this.details.orders.some(o=>o.state==='pending') },
    offer() { return this.offers.find(o=>o.plan===this.plan) },
    price() { return this.offer && quote(this.offer,this.months) },
    modes() { return solutions.filter(s=>this.space.plan==='Partner'?s.plan!=='Partner':s.plan===this.space.plan) },
    expired() { return Date.parse(this.space.ends)<=Date.now() },
    url() { return '/commerce/workspaces/'+this.selected }
  },
  watch:{plan(){this.consent=false},months(){this.consent=false}},
  created() { this.reload() },
  methods:{
    goOrder(id){document.getElementById('order-'+id)?.scrollIntoView()},
    openNewBook(){const box=this.$refs.newBookBox;if(box){box.open=true;box.scrollIntoView()}},
    orderTitle(o){const kind={change:'Đổi sang gói ',addon:'Mua thêm cho gói ',renew:'Gia hạn gói ',new:'Gói '}[o.kind]||'Gói '
      return kind+o.plan+(o.months?', '+o.months+' tháng':'')},
    // G02: accept a quote; the server creates the change order at the quoted price.
    acceptQuote({id,keepUnits}){return this.run(async()=>{const order=await request.post(this.url+'/quotes/'+id+'/accept',{consent:true,keepUnits},local)
      await this.load();this.$nextTick(()=>document.getElementById('order-'+order.id)?.scrollIntoView())})},
    // G06: an expired order is recreated through the normal form, so price and consent are confirmed again.
    recreate(o){if(!this.space.plan)this.plan=o.plan;this.months=o.months;this.consent=false;this.requestId=null
      this.$nextTick(()=>this.$refs.orderForm?.scrollIntoView())},
    openSupport(kind,text){this.caseType=kind;this.caseText=text
      this.$nextTick(()=>{const box=this.$refs.supportBox;if(box){box.open=true;box.scrollIntoView()}})},
    // G11: start a reconciliation case pre-filled with the receipt reference.
    reconcile(p){this.openSupport('reconcile','Tra soát giao dịch '+p.reference+', số tiền '+money(p.amount)+(p.transfer_code?', đơn '+p.transfer_code:''))},
    // G03: limit reached or near; plan changes go through a quote (G02).
    requestUpgrade(){const u=this.details.usage
      this.openSupport('change','Yêu cầu nâng gói '+this.space.plan+': đang dùng '+u.units+'/'+u.unitLimit+' đơn vị, '+u.seats+'/'+u.seatLimit+' người dùng.')},
    contract(o){
      const text=[o.buyer_name,o.buyer_tax,o.address,o.transfer_code,o.plan+' · '+o.months+' tháng',
        money(o.total),o.terms_version,this.date(o.accepted_at),o.terms].join('\n')
      const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
      const a=document.createElement('a');a.href=url;a.download=o.transfer_code+'-hop-dong.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    },
    money, date(v){return new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})},
    async run(work) { if(this.busy)return; this.busy=true;this.error=''
      try { await work() } catch(e){ this.error=(e.response && e.response.data.message) || 'Không thể hoàn tất. Kiểm tra quyền, dữ liệu và trạng thái đơn.' }
      finally {this.busy=false}
    },
    async load() {
      this.spaces=await request.get('/commerce/workspaces',local)
      if(!this.spaces.some(s=>s.id===this.selected))this.selected=this.spaces[0]?.id || ''
      this.details=null
      if(!this.space)return
      this.details=await request.get(this.url,local)
      const order=this.$route.query.order
      if(order && this.details.orders.some(o=>o.id===order))this.$nextTick(()=>document.getElementById('order-'+order)?.scrollIntoView())
      if(this.space.plan)this.plan=this.space.plan
      this.mode=this.modes[0]?.mode || ''
      this.draftVersion=0
      this.newBook={name:'',mst:'',email:'',opened:'',address:'',authorized:false}
      this.unitLookup=''
      if(this.space.plan && this.space.role==='owner' && !this.expired){
        const draft=await request.get(this.url+'/setup-draft',local)
        this.draftVersion=draft.version
        if(draft.version){
          for(const key of ['name','mst','email','opened','address'])this.newBook[key]=draft[key]
          if(this.modes.some(m=>m.mode===draft.mode))this.mode=draft.mode
        }
      }
    },
    reload(){return this.run(async()=>{const [offers,books,channels]=await Promise.all([request.get('/commerce/catalog',local),request.get('/portal/access/units',local),request.get('/commerce/channels',local)])
      this.offers=offers;this.books=books;this.gatewayEnabled=channels.gateway;await this.load();this.loaded=true})},
    gateway(o){return this.run(async()=>{const result=await request.post(this.url+'/orders/'+o.id+'/gateway',{},local);window.location.assign(result.url)})},
    lookup(unit){return this.run(async()=>{const code=unit?this.newBook.mst:this.taxCode
      const r=await request.get('/commerce/tax/'+encodeURIComponent(code),local)
      this[unit?'unitLookup':'buyerLookup']=!r.found?'Chưa tra được MST. Vui lòng nhập thủ công.':r.record.status==='ceased'?'MST đã ngừng hoạt động. Kiểm tra trước khi tiếp tục.':'Đã tra cứu. Bạn có thể chỉnh sửa.'
      if(r.found){if(unit){this.newBook.name=r.record.name;this.newBook.address=r.record.address}else{this.buyer=r.record.name;this.address=r.record.address}}})},
    selectSpace(){this.details=null;this.invoiceOrder='';this.requestId=null;this.consent=false;this.buyer='';this.address='';this.email='';this.taxCode='';this.mst='';this.authority=false;this.inviteLink='';this.inviteUnit='';return this.reload()},
    createSpace(){return this.run(async()=>{const s=await request.post('/commerce/workspaces',{name:this.name},local);this.selected=s.id;this.name='';this.consent=false;this.requestId=null;await this.load()})},
    place(){return this.run(async()=>{if(!this.requestId)this.requestId=crypto.randomUUID()
      await request.post(this.url+'/orders',{requestId:this.requestId,plan:this.plan,months:this.months,version:this.offer.version,termsVersion:this.offer.terms_version,
        consent:this.consent,buyer:this.buyer,address:this.address,email:this.email,taxCode:this.taxCode,total:this.price.total},local)
      this.requestId=null;this.consent=false;await this.load()
    })},
    async cancel(o){try{await this.$confirm('Hủy đơn '+o.id+'?', 'Xác nhận hủy đơn')}catch{return}
      return this.run(async()=>{await request.delete(this.url+'/orders/'+o.id,local);await this.load()})},
    setup(){return this.run(async()=>{await request.post(this.url+'/units',{mst:this.mst,opened:this.opened,mode:this.mode,authorized:this.authority,structure:this.structure,parent:this.parent},local);await this.load()})},
    assignBook(){return this.run(async()=>{await request.put(this.url+'/units/'+this.taskUnit+'/assignment',{email:this.taskEmail,month:this.taskMonth,reviewer:this.reviewer},local);this.$message.success('Đã lưu phân công')})},
    async lockPeriod(locked){try{await this.$confirm((locked?'Khóa':'Mở')+' kỳ '+this.taskMonth+' cho '+this.taskUnit+'?')}catch{return}
      return this.run(async()=>{await request.put(this.url+'/units/'+this.taskUnit+'/period',{month:this.taskMonth,locked},local);this.$message.success('Đã cập nhật kỳ')})},
    exportBook(u){return this.run(async()=>{const blob=await request.get(this.url+'/units/'+u.mst+'/export',{...local,responseType:'blob',timeout:120000})
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TrustBook-'+u.mst+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})},
    updateCase(c){return this.run(async()=>{
      await request.post(this.url+'/requests/'+c.id,{state:{open:'working',working:'resolved',resolved:'open'}[c.state],note:this.caseNotes[c.id]},local)
      this.$delete(this.caseNotes,c.id)
      await this.load()
    })},
    support(){return this.run(async()=>{await request.post(this.url+'/requests',{email:this.caseEmail,kind:this.caseType,description:this.caseText,plan:this.space.plan,orderId:this.caseType==='invoice'?this.invoiceOrder:null},local);this.caseText='';await this.load()})},
    saveSetup(){return this.run(async()=>{
      const r=await request.put(this.url+'/setup-draft',{name:this.newBook.name,mst:this.newBook.mst,email:this.newBook.email,
        opened:this.newBook.opened,address:this.newBook.address,mode:this.mode,version:this.draftVersion},local)
      this.draftVersion=r.version
    })},
    applyBook(){return this.run(async()=>{await request.post(this.url+'/book-requests',{...this.newBook,mode:this.mode,draftVersion:this.draftVersion},local);this.newBook={name:'',mst:'',email:'',opened:'',address:'',authorized:false};await this.load()})},
    invite(){return this.run(async()=>{this.inviteLink='';const result=await request.post(this.url+'/invitations',{email:this.inviteEmail,role:this.inviteRole,mst:this.inviteUnit},local)
      this.inviteLink=window.location.href.split('#')[0]+'#/portal/service?invite='+result.id})},
    accept(){return this.run(async()=>{const result=await request.post('/commerce/invitations/'+encodeURIComponent(this.$route.query.invite)+'/accept',{},local)
      this.selected=result.workspace;this.books=await request.get('/portal/access/units',local)
      await this.$router.replace('/portal/service');await this.load()})},
    openBook(u){setUnit(u.mst,Number(u.opened.slice(0,4)))
      if(u.mode==='household')return this.$router.push({path:'/portal/thu-chi/'+u.mst,query:{day:u.opened}})
      window.location.hash='/dashboard';window.location.reload()}
  }
}
</script>
<style scoped>
.contract-dialog{box-sizing:border-box;width:100vw;max-width:100vw;height:100vh;max-height:100vh;border:0;padding:clamp(20px,5vw,80px)}.service{max-width:920px;margin:auto;padding:24px;color:var(--tb-ink)}section{background:var(--tb-surface);border:1px solid var(--tb-line);border-radius:var(--tb-radius);padding:20px;margin:14px 0}
h1{font-size:29px;font-weight:700;letter-spacing:-0.02em;color:var(--tb-brand)}h2{font-size:21px;font-weight:700}article{border-top:1px solid var(--tb-line);margin-top:12px}form{display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin:12px 0}.order{display:grid;max-width:620px}
.pay{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:10px 0}.pay div{display:contents}.pay dt{color:#3D4659}.pay dd{margin:0}.mono{font-family:'IBM Plex Mono',Consolas,monospace}.num{font-variant-numeric:tabular-nums}.hint{font-size:13.5px;color:#3D4659}
.payments{overflow-x:auto;margin:10px 0}.payments table{border-collapse:collapse;width:100%;font-size:13.5px}.payments th,.payments td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--tb-line);vertical-align:top}.payments button{padding:2px 8px;font-size:13px}
.steps ol{list-style:none;margin:14px 0;padding:0;border-top:1px solid var(--tb-line)}
.steps li{display:flex;gap:14px;padding:12px 0 12px 12px;border-bottom:1px solid var(--tb-line);border-left:3px solid transparent;color:var(--tb-muted)}
.steps li.is-now{border-left-color:var(--tb-seal);color:var(--tb-ink)}.steps li.is-done{color:var(--tb-ink)}
.steps__no{flex:none;width:28px;height:28px;display:grid;place-items:center;border:1px solid var(--tb-line-strong,#A9B1C2);border-radius:50%;font-weight:700;font-variant-numeric:tabular-nums}
.steps li.is-now .steps__no{background:var(--tb-brand);border-color:var(--tb-brand);color:#fff}
.steps strong{font-weight:700}.steps__done{margin-left:10px;color:var(--tb-ok);font-weight:600;font-size:14px}.steps li p{margin:6px 0 0;line-height:1.55}
.steps__action{margin-top:10px}.steps__go{display:inline-block;margin-top:4px;font-weight:600}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
label{display:grid;gap:5px}.check{display:flex;align-items:center}.terms{white-space:pre-line}input,select,button{padding:8px;border:1px solid #C3C9D6;border-radius:var(--tb-radius);max-width:100%;font:inherit}button{background:var(--tb-action);border-color:var(--tb-action);color:white;cursor:pointer;font-weight:600}button:hover:not(:disabled){background:var(--tb-action-hover)}button:disabled{opacity:.55}[role=alert]{color:#B42318}
</style>
