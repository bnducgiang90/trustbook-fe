<template>
  <div id="page-container">
    <header class="tb-voucher-head"><div><router-link class="tb-link" to="/portal/documents">Sổ chứng từ</router-link><h1>{{ $route.meta.title }}</h1></div><button type="button" class="tb-secondary" @click="printVoucher">In chứng từ</button></header>
    <div class="grp-nhat-ky-chung">
      <NhatKyChung :popup-ref="popupRef" />
    </div>

    <div class="grp-table">
      <HachToan v-if="activeTab === 'TAB_HACH_TOAN'" :popup-ref="popupRef" />
      <NhapVatTu v-if="activeTab === 'TAB_NHAP_VAT_TU'" :popup-ref="popupRef" />
      <XuatVatTu v-if="activeTab === 'TAB_XUAT_VAT_TU'" :popup-ref="popupRef" />
      <HoaDonMuaVao
        v-if="activeTab === 'TAB_HOA_DON_MUA_VAO'"
        :popup-ref="popupRef"
      />
      <HoaDonBanRa
        v-if="activeTab === 'TAB_HOA_DON_BAN_RA'"
        :popup-ref="popupRef"
      />
      <VoucherHistory v-if="activeTab === 'TAB_LICH_SU' && hdrId" :hdr-id="hdrId" />
    </div>

    <div class="grp-control">
      <div class="grp-control-tab">
        <span
          v-if="isHachToan"
          @click="activeTab = 'TAB_HACH_TOAN'"
          :class="{ 'active-tab': activeTab === 'TAB_HACH_TOAN' }"
          >Hạch toán</span
        >
        <span
          v-if="isNhapVatTu"
          @click="activeTab = 'TAB_NHAP_VAT_TU'"
          :class="{ 'active-tab': activeTab === 'TAB_NHAP_VAT_TU' }"
          >Nhập vật tư</span
        >
        <span
          v-if="isXuatVatTu"
          @click="activeTab = 'TAB_XUAT_VAT_TU'"
          :class="{ 'active-tab': activeTab === 'TAB_XUAT_VAT_TU' }"
          >Xuất vật tư</span
        >
        <span
          v-if="isHoaDonMuaVao"
          @click="activeTab = 'TAB_HOA_DON_MUA_VAO'"
          :class="{ 'active-tab': activeTab === 'TAB_HOA_DON_MUA_VAO' }"
          >Hóa đơn mua vào</span
        >
        <span
          v-if="isHoaDonBanRa"
          @click="activeTab = 'TAB_HOA_DON_BAN_RA'"
          :class="{ 'active-tab': activeTab === 'TAB_HOA_DON_BAN_RA' }"
          >Hóa đơn bán ra</span
        >
        <span
          v-if="hdrId"
          @click="activeTab = 'TAB_LICH_SU'"
          :class="{ 'active-tab': activeTab === 'TAB_LICH_SU' }"
          >Lịch sử</span
        >
      </div>
      <div class="grp-control-button">
        <el-button type="primary" @click="sendData">Ghi và gửi duyệt</el-button>
        <router-link class="grp-control-link" to="/portal/voucher-reviews">Danh sách duyệt</router-link>
        <el-button
          @click="initData"
          :disabled="!nhatKyChung.chungTu || !nhatKyChung.chungTu.hdr_id"
          >Thêm chứng từ</el-button
        >
      </div>
    </div>

    <TablePopup ref="popupRef" />
  </div>
</template>

<script>
import NhatKyChung from "./NhatKyChung";
import HachToan from "./HachToan";
import NhapVatTu from "./NhapVatTu";
import XuatVatTu from "./XuatVatTu";
import HoaDonMuaVao from "./HoaDonMuaVao";
import HoaDonBanRa from "./HoaDonBanRa";
import { mapState, mapActions } from "vuex";
import TablePopup from "@/components/TablePopup";
import VoucherHistory from './VoucherHistory'

export default {
  components: {
    NhatKyChung,
    HachToan,
    NhapVatTu,
    XuatVatTu,
    HoaDonMuaVao,
    HoaDonBanRa,
    TablePopup,
    VoucherHistory,
  },
  data() {
    return {
      popupRef: null, // Lưu reference của popup
      activeTab: "TAB_HACH_TOAN", // Tab mặc định khi load trang
      isHachToan: false,
      isNhapVatTu: false,
      isXuatVatTu: false,
      isHoaDonMuaVao: false,
      isHoaDonBanRa: false,
    };
  },

  computed: {
    ...mapState("nhapchungtu", [
      "nhatKyChung",
      "lstKhachHang",
      "lstNhaCungCap",
      "lstTaiKhoan",
    ]),
    // Spec P12: a saved voucher shows its edit history.
    hdrId() {
      const c = this.nhatKyChung && this.nhatKyChung.chungTu;
      return c && c.hdr_id ? String(c.hdr_id) : "";
    },
    popupData() {
      return this.popup.data;
    },
    popupColumns() {
      return this.popup.columns;
    },
    popupWidth() {
      return this.popup.width;
    },
    popupFullscreen() {
      return this.popup.fullscreen;
    },
    popupTitle() {
      return this.popup.title;
    },
  },

  methods: {
    printVoucher() { window.print() },
    ...mapActions("nhapchungtu", [
      "loaiChungTu",
      "loadKhachHang",
      "loadNhaCungCap",
      "loadNguoiGiaoDich",
      "loadTaiKhoan",
      "loadHinhThucTT",
      "loadVatTu",
      "loadKhoHang",
      "loadTaiKhoanNganHang",
      "loadCanBo141",
      "handleRowSelected",
      "updateLoaiChungTu",
      "updateTabType",
      "sendData",
      "initData",
    ]),
    onSubmit() {
      console.log("submit!");
    },
    getLoaiChungTu() {
      const path = this.$route.path; // Lấy đường dẫn hiện tại
      const parts = path.split("/"); // Tách đường dẫn thành mảng

      if (parts.length < 3) return;

      const loaiChungTu = this.$route.params.kind || parts[2];
      this.updateLoaiChungTu(loaiChungTu); // Cập nhật vào Vuex store

      // Mapping loại chứng từ với cấu hình tương ứng
      const configMap = {
        phieuthutienmat: {
          isHachToan: true,
          isNhapVatTu: false,
          isXuatVatTu: true,
          isHoaDonMuaVao: false,
          isHoaDonBanRa: true,
        },
        phieuchitienmat: {
          isHachToan: true,
          isNhapVatTu: true,
          isXuatVatTu: false,
          isHoaDonMuaVao: true,
          isHoaDonBanRa: false,
        },
        phieunhapvattucongcu: {
          isHachToan: true,
          isNhapVatTu: true,
          isXuatVatTu: false,
          isHoaDonMuaVao: true,
          isHoaDonBanRa: false,
        },
        phieuxuatvattucongcu: {
          isHachToan: true,
          isNhapVatTu: false,
          isXuatVatTu: true,
          isHoaDonMuaVao: false,
          isHoaDonBanRa: true,
        },
        banhangthutiensau: {
          isHachToan: true,
          isNhapVatTu: false,
          isXuatVatTu: true,
          isHoaDonMuaVao: false,
          isHoaDonBanRa: true,
        },
        chungtunganhang: {
          isHachToan: true,
          isNhapVatTu: false,
          isXuatVatTu: false,
          isHoaDonMuaVao: true,
          isHoaDonBanRa: false,
        },
        chungtughiso: {
          isHachToan: true,
          isNhapVatTu: false,
          isXuatVatTu: false,
          isHoaDonMuaVao: false,
          isHoaDonBanRa: false,
        },
        chungtuluuchuyennoibo: {
          isHachToan: true,
          isNhapVatTu: true,
          isXuatVatTu: true,
          isHoaDonMuaVao: false,
          isHoaDonBanRa: false,
        },
      };

      // Gán giá trị từ mapping, nếu không tìm thấy thì giữ nguyên giá trị hiện tại
      Object.assign(this, configMap[loaiChungTu] || {});
    },
    handleTabClick(tab) {
      this.updateTabType(tab.name); // Cập nhật state tabtype với giá trị tab hiện tại
    },
  },
  mounted() {
    this.popupRef = this.$refs.popupRef; // Gán reference cho popup
    this.getLoaiChungTu();
    this.loadKhachHang();
    this.loadNhaCungCap();
    this.loadTaiKhoan();
    // this.loadTaiKhoanChiTiet()
    this.loadHinhThucTT();
    this.loadVatTu();
    this.loadNguoiGiaoDich();
    this.loadKhoHang();
    this.loadTaiKhoanNganHang();
    this.loadCanBo141();
  },
};
</script>

<style>
#page-container {
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 50px);
  height: auto;
  padding: 16px;
  background: var(--tb-canvas);
}

/* Phần đầu */
.grp-nhat-ky-chung {
  border-radius: var(--tb-radius) var(--tb-radius) 0 0;
  background: var(--tb-surface);
  flex: 0 0 auto; /* Không co giãn, không chiếm thêm không gian */
}

/* Phần giữa */
.grp-table {
  background: var(--tb-surface);
  flex: 1 1 auto; /* Co giãn để chiếm khoảng giữa */
  overflow: auto; /* Nếu nội dung dài thì scroll */
}

/* Phần dưới */
.grp-control {
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  /* align-items: center; */
  /* padding: 10px; */
  border-top: 1px solid var(--tb-line);
  background-color: var(--tb-tint);
  min-height: 58px;
}

/* Tab bên trái */
.grp-control-tab {
  display: flex;
  gap: 0px; /* khoảng cách giữa các tab */
}

.grp-control-tab span {
  padding: 8px 16px;
  border: 1px solid transparent;
  border-radius: 0 0 4px 4px; /* Bo góc dưới thay vì trên */
  background-color: transparent;
  cursor: pointer;
  color: var(--tb-muted);
  font-weight: 500;
  transition: all 0.2s ease;
}

.grp-control-tab span:hover {
  background-color: var(--tb-tint);
}

/* Tab đang được chọn */
.grp-control-tab .active-tab {
  background-color: var(--tb-surface);
  border-color: var(--tb-line);
  border-top: 2px solid var(--tb-seal);
  color: var(--tb-link);
  font-weight: 600;
}

/* Button bên phải */
.grp-control-button {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-right: 8px;
}
.grp-control-button .el-button + .el-button { margin-left: 0; }
.grp-control-link {
  padding: 9px 15px;
  border: 1px solid var(--tb-line, #D5DAE5);
  border-radius: var(--tb-radius, 6px);
  background: var(--tb-surface, #fff);
  color: var(--tb-link, #1B2E6E);
  font-weight: 600;
  font-size: 14px;
}
.grp-control-link:hover { border-color: var(--tb-link, #1B2E6E); }

/* ===== CHỈNH KHOẢNG CÁCH GIỮA CÁC DÒNG - DÒNG TRÊN VS DÒNG DƯỚI */
.el-form-item {
  margin-bottom: 8px;
}

/* ======================MOI THEM============================ */
/* Vùng bao popup bảng */
.popup-table-wrapper {
  padding: 16px;
  background: var(--tb-tint);
  border-radius: var(--tb-radius);
  border: 1px solid var(--tb-line);
}

/* Container bảng */
.table-container {
  overflow-x: auto;
  background: var(--tb-surface);
  border-radius: var(--tb-radius);
  border: 1px solid var(--tb-line);
}

/* Nếu component TableData render <table>, áp dụng CSS bên dưới */
.table-container table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  font-family: inherit;
  font-variant-numeric: tabular-nums;
}

.table-container th {
  background-color: var(--tb-head);
  font-weight: bold;
  padding: 2px 4px;
  border-bottom: 1px solid var(--tb-line);
  color: var(--tb-ink);
  text-align: left;
}

.table-container td {
  padding: 5px 7px;
  border-bottom: 1px solid var(--tb-line);
  color: var(--tb-ink);
  vertical-align: middle;
}

.table-container tr:hover {
  background-color: var(--tb-tint);
}

/* Căn phải các cột cần căn phải */
.table-container td.align-right {
  text-align: right;
}

/* Căn giữa các cột cần căn giữa */
.table-container td.align-center {
  text-align: center;
}

/* Dòng tổng: nét chốt sổ gạch đôi dưới tổng tiền (bộ nhận diện, mục 8) */
.table-container tr.summary-row td {
  font-weight: bold;
  background-color: var(--tb-tint);
  border-bottom: 4px double var(--tb-ink);
}

/* Tùy chọn: dòng bị chọn */
.table-container tr.selected-row {
  background-color: var(--tb-head) !important;
}

/* Cải thiện giao diện input nếu có ô nhập trong bảng */
.table-container input {
  border: 1px solid #C3C9D6;
  border-radius: 4px;
  padding: 2px 4px;
  font-size: 12px;
  width: 100%;
  box-sizing: border-box;
}

.table-container input:focus {
  outline: none;
  border-color: var(--tb-brand);
  box-shadow: 0 0 0 2px var(--tb-focus);
}
</style>
<style scoped>
.tb-voucher-head { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px; }
.tb-voucher-head h1 { font-size:24px; margin:6px 0; color:var(--tb-brand); font-weight:700; letter-spacing:-0.02em; }
.grp-control-tab { flex-wrap:wrap; }
</style>
