<template>
  <div class="taikhoan-container">
    <el-card>
      <div class="catalog-actions">
        <div class="catalog-search">
          <el-input
            v-model="searchQuery"
            placeholder="Nhập số hiệu hoặc tên tài khoản để tìm kiếm"
            clearable
            style="width: 400px;"
            @keyup.enter.native="handleSearch"
          />
          <el-button type="primary" icon="el-icon-search" @click="handleSearch">Tìm kiếm</el-button>
        </div>
        <el-button type="primary" icon="el-icon-plus" @click="openCreateDialog">Thêm mới</el-button>
      </div>
      <el-table
        :data="accounts"
        border
        style="width: 100%"
        v-loading="loading"
        empty-text="Không có dữ liệu"
      >
        <el-table-column
          label="STT"
          type="index"
          width="60"
          :index="indexMethod"
          align="center"
        />
        <el-table-column align="center" label="Thao tác" width="120">
          <template slot-scope="scope">
            <catalog-row-actions
              :active="scope.row.trang_thai === 1"
              @detail="openDetailDialog(scope.row)"
              @edit="openEditDialog(scope.row)"
              @change-status="scope.row.trang_thai === 1 ? handleDisable(scope.row) : handleEnable(scope.row)"
            />
          </template>
        </el-table-column>
        <el-table-column prop="mst" label="MST" width="120" v-if="false"/>
        <el-table-column prop="sohieutk" label="Số hiệu TK" width="120" />
        <el-table-column prop="ten_tk" label="Tên tài khoản" min-width="100" />
        <!-- <el-table-column prop="ten_tk_ta" label="Tên tài khoản TA" min-width="120" /> -->
        <el-table-column prop="du_no_dau_ky" label="Dư nợ đầu kỳ (VND)" width="140" align="right">
          <template slot-scope="scope">
            {{ formatCurrency(scope.row.du_no_dau_ky) }}
          </template>
        </el-table-column>
        <el-table-column prop="du_co_dau_ky" label="Dư có đầu kỳ (VND)" width="140" align="right">
          <template slot-scope="scope">
            {{ formatCurrency(scope.row.du_co_dau_ky) }}
          </template>
        </el-table-column>
        <!-- <el-table-column prop="chitiet_doituong" label="Chi tiết đối tượng" width="120" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.chitiet_doituong === 1 ? 'success' : 'info'">
              {{ scope.row.chitiet_doituong === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="tk_vattu_hanghoa" label="TK vật tư hàng hóa" width="140" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.tk_vattu_hanghoa === 1 ? 'success' : 'info'">
              {{ scope.row.tk_vattu_hanghoa === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="cap_chitet" label="Cấp chi tiết" width="110" align="center" />
        <el-table-column prop="phieu_thu" label="Phiếu thu" width="90" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.phieu_thu === 1 ? 'success' : 'info'">
              {{ scope.row.phieu_thu === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="phieu_chi" label="Phiếu chi" width="90" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.phieu_chi === 1 ? 'success' : 'info'">
              {{ scope.row.phieu_chi === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="phieu_nhap" label="Phiếu nhập" width="100" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.phieu_nhap === 1 ? 'success' : 'info'">
              {{ scope.row.phieu_nhap === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="phieu_xuat" label="Phiếu xuất" width="100" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.phieu_xuat === 1 ? 'success' : 'info'">
              {{ scope.row.phieu_xuat === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="ban_hang" label="Bán hàng" width="90" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.ban_hang === 1 ? 'success' : 'info'">
              {{ scope.row.ban_hang === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="ngan_hang" label="Ngân hàng" width="100" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.ngan_hang === 1 ? 'success' : 'info'">
              {{ scope.row.ngan_hang === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="tien_luong" label="Tiền lương" width="100" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.tien_luong === 1 ? 'success' : 'info'">
              {{ scope.row.tien_luong === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="khau_hao" label="Khấu hao" width="90" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.khau_hao === 1 ? 'success' : 'info'">
              {{ scope.row.khau_hao === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="gia_thanh" label="Giá thành" width="90" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.gia_thanh === 1 ? 'success' : 'info'">
              {{ scope.row.gia_thanh === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="luu_chuyen_nb" label="Lưu chuyển NB" width="120" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.luu_chuyen_nb === 1 ? 'success' : 'info'">
              {{ scope.row.luu_chuyen_nb === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="tinh_gia_von" label="Tính giá vốn" width="120" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.tinh_gia_von === 1 ? 'success' : 'info'">
              {{ scope.row.tinh_gia_von === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="chung_tu_khac" label="Chứng từ khác" width="120" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.chung_tu_khac === 1 ? 'success' : 'info'">
              {{ scope.row.chung_tu_khac === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="ngoai_bang" label="Ngoài bảng" width="100" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.ngoai_bang === 1 ? 'success' : 'info'">
              {{ scope.row.ngoai_bang === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="su_dung" label="Sử dụng" width="90" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.su_dung === 1 ? 'success' : 'info'">
              {{ scope.row.su_dung === 1 ? 'Có' : 'Không' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="tu_ngay" label="Từ ngày" width="130" align="center">
          <template slot-scope="scope">
            {{ scope.row.tu_ngay ? (new Date(scope.row.tu_ngay)).toLocaleDateString('vi-VN') : '' }}
          </template>
        </el-table-column>
        <el-table-column prop="den_ngay" label="Đến ngày" width="130" align="center">
          <template slot-scope="scope">
            {{ scope.row.den_ngay ? (new Date(scope.row.den_ngay)).toLocaleDateString('vi-VN') : '' }}
          </template>
        </el-table-column> -->
        <el-table-column prop="trang_thai" label="Trạng thái" width="100" align="center">
          <template slot-scope="scope">
            <el-tag :type="scope.row.trang_thai === 1 ? 'success' : 'danger'">
              {{ scope.row.trang_thai === 1 ? 'Hoạt động' : 'Hủy kích hoạt' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Tài khoản chi tiết" width="160">
          <template slot-scope="scope">
            <el-tag
              type="primary"
              style="cursor:pointer; font-size: 12px; font-weight: bold;"
              @click="openSubAccountDrawer(scope.row)"
            >
              Tài khoản chi tiết (<span class="highlight-ct">{{ scope.row.total_tk_ct }}</span>)
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
      <table-pager :page="pagination.page" :page-size="pagination.pageSize" :total="pagination.total" @change="handlePageChange" />
    </el-card>

    <!-- Account Form Dialog -->
    <AccountForm
      :locked-to-year="lockedToYear"
      :visible.sync="formDialog.visible"
      :is-edit="formDialog.isEdit"
      :account-data="formDialog.accountData"
      @success="handleFormSuccess"
      @close="handleFormClose"
    />

    <!-- Account Detail Dialog -->
    <AccountDetail
      :visible.sync="detailDialog.visible"
      :account-data="detailDialog.accountData"
      @close="handleDetailClose"
    />

    <!-- Sub-Account Drawer -->
    <el-drawer
      :visible.sync="subAccountDrawer.visible"
      size="max(55%, min(860px, 100%))"
      custom-class="sub-drawer"
      @close="closeSubAccountDrawer"
    >
      <div class="custom-drawer-title">
        Danh sách tài khoản chi tiết của <span>{{ subAccountDrawer.ten_tk }}</span>
        (<span class="sohieutk-highlight">{{ subAccountDrawer.sohieutk }}</span>)
        <!-- <el-button
          icon="el-icon-close"
          @click="closeSubAccountDrawer"
          circle
          size="mini"
          style="float: right; margin-top: 2px;"
        /> -->
      </div>
      <div class="drawer-content-padding">
        <div class="catalog-actions">
          <div class="catalog-search">
            <el-input
              v-model="subAccountDrawer.searchQuery"
              placeholder="Nhập số hiệu hoặc tên chi tiết để tìm kiếm"
              clearable
              style="width: 300px;"
              @keyup.enter.native="handleSubAccountPageChange(1)"
            />
            <el-button type="primary" icon="el-icon-search" @click="handleSubAccountPageChange(1)">Tìm kiếm</el-button>
          </div>
          <el-button type="primary" icon="el-icon-plus" @click="openSubAccountForm(false)">Thêm mới</el-button>
        </div>
        <!-- Tổng dư nợ/có đầu kỳ -->
        <el-table
          :data="subAccountDrawer.accounts"
          border
          style="width: 100%"
          v-loading="subAccountDrawer.loading"
          empty-text="Không có dữ liệu"
          max-height="400"
        >
          <!-- <el-table-column label="STT" type="index" width="60" :index="subAccountIndexMethod" align="center" /> -->
          <el-table-column prop="ma_chitiet" label="Mã chi tiết" width="110" />
          <el-table-column prop="ten_chitiet" label="Tên chi tiết" min-width="150" />
          <el-table-column prop="du_no_dau_ky" label="Dư nợ đầu kỳ (VND)" width="130" align="right">
            <template slot-scope="scope">
              {{ formatCurrency(scope.row.du_no_dau_ky) }}
            </template>
          </el-table-column>
          <el-table-column prop="du_co_dau_ky" label="Dư có đầu kỳ (VND)" width="130" align="right">
            <template slot-scope="scope">
              {{ formatCurrency(scope.row.du_co_dau_ky) }}
            </template>
          </el-table-column>
          <el-table-column prop="trang_thai" label="Trạng thái" width="120" align="center">
            <template slot-scope="scope">
              <status-text :text="scope.row.trang_thai === 1 ? 'Hoạt động' : 'Hủy kích hoạt'" />
            </template>
          </el-table-column>
          <el-table-column align="center" label="Thao tác" width="90">
            <template slot-scope="scope">
              <catalog-row-actions
                :details="false"
                :active="scope.row.trang_thai === 1"
                @edit="openSubAccountForm(true, scope.row)"
                @change-status="scope.row.trang_thai === 1 ? handleDisableSubAccount(scope.row) : handleEnableSubAccount(scope.row)"
              />
            </template>
          </el-table-column>
        </el-table>
        <div class="balance-pagination-row">
          <dl class="sub-totals">
            <div>
              <dt>Tổng dư nợ đầu kỳ</dt>
              <dd data-testid="sub-total-debit">{{ formatCurrency(shownTotals.debit) }} VND</dd>
            </div>
            <div>
              <dt>Tổng dư có đầu kỳ</dt>
              <dd data-testid="sub-total-credit">{{ formatCurrency(shownTotals.credit) }} VND</dd>
            </div>
          </dl>
          <table-pager :page="subAccountDrawer.pagination.page" :page-size="subAccountDrawer.pagination.pageSize" :total="subAccountDrawer.pagination.total" @change="handleSubAccountPageChange" />
        </div>
        <p v-if="shownTotals.unsaved" class="sub-totals-note" role="status">
          Tổng đang tính theo số bạn nhập. Bấm {{ subAccountDrawer.isEdit ? 'Cập nhật' : 'Thêm mới' }} để lưu.
        </p>
        <!-- Sub-Account Form Inline -->
        <div v-if="subAccountDrawer.showForm" ref="subFormBox" class="sub-form-box">
          <el-form
            ref="subAccountForm"
            class="sub-form"
            :model="subAccountDrawer.formData"
            :rules="subAccountDrawer.rules"
            label-width="150px"
            label-position="left"
          >
            <el-row :gutter="20">
              <el-col :span="12">
                <el-form-item label="MST" prop="mst">
                  <el-input v-model="subAccountDrawer.formData.mst" placeholder="MST" readonly />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="Số hiệu TK" prop="sohieutk">
                  <el-input v-model="subAccountDrawer.formData.sohieutk" placeholder="Số hiệu tài khoản" readonly />
                </el-form-item>
              </el-col>
            </el-row>
            <el-row :gutter="20">
              <el-col :span="12">
                <el-form-item label="Mã chi tiết" prop="ma_chitiet">
                  <el-input v-model="subAccountDrawer.formData.ma_chitiet" placeholder="Nhập mã chi tiết" clearable />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="Tên chi tiết" prop="ten_chitiet">
                  <el-input v-model="subAccountDrawer.formData.ten_chitiet" placeholder="Nhập tên chi tiết" clearable />
                </el-form-item>
              </el-col>
            </el-row>
            <el-row :gutter="20">
              <el-col :span="12">
                <el-form-item label="Dư nợ đầu kỳ (VND)" prop="du_no_dau_ky">
                  <el-input-number v-model="subAccountDrawer.formData.du_no_dau_ky" :disabled="Boolean(lockedToYear)" :precision="0" :step="1000" :min="0" style="width: 100%" placeholder="0" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="Dư có đầu kỳ (VND)" prop="du_co_dau_ky">
                  <el-input-number v-model="subAccountDrawer.formData.du_co_dau_ky" :disabled="Boolean(lockedToYear)" :precision="0" :step="1000" :min="0" style="width: 100%" placeholder="0" />
                </el-form-item>
              </el-col>
            </el-row>
            <p v-if="lockedToYear" class="tb-help" data-testid="first-year-note">{{ lockNote }}</p>
            <el-form-item label="Trạng thái" prop="trang_thai">
              <el-switch v-model="subAccountDrawer.formData.trang_thai" :active-value="1" :inactive-value="0" active-text="Hoạt động" inactive-text="Hủy kích hoạt" />
            </el-form-item>
            <el-form-item label="Ghi chú" prop="ghi_chu">
              <el-input v-model="subAccountDrawer.formData.ghi_chu" type="textarea" :rows="2" placeholder="Nhập ghi chú (nếu có)" />
            </el-form-item>
          </el-form>
          <div class="sub-form-actions">
            <el-button @click="closeSubAccountForm">Hủy</el-button>
            <el-button type="primary" :loading="subAccountDrawer.formLoading" @click="submitSubAccountForm">
              {{ subAccountDrawer.isEdit ? 'Cập nhật' : 'Thêm mới' }}
            </el-button>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import { formatVndAmount } from '@/utils/amount'
import TablePager from '@/components/TablePager'
import StatusText from '@/components/StatusText'
import CatalogRowActions from '@/components/CatalogRowActions'
import service from '@/utils/request';
import AccountForm from './components/AccountForm.vue';
import { firstYearNote, loadLockedFirstYear, storedBalances } from '@/utils/opening-year'
import AccountDetail from './components/AccountDetail.vue';
const baseUrl = process.env.VUE_APP_KLKT_APP_BASE_API;

export default {
  name: 'DmTaiKhoanList',
  components: {
    StatusText,
    TablePager,
    CatalogRowActions,
    AccountForm,
    AccountDetail,
  },
  data() {
    return {
      searchQuery: '',
      accounts: [],
      loading: false,
      lockedToYear: null,
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0,
      },
      formDialog: {
        visible: false,
        isEdit: false,
        accountData: {}
      },
      detailDialog: {
        visible: false,
        accountData: {}
      },
      subAccountDrawer: {
        visible: false,
        title: '',
        ten_tk: '',
        sohieutk: '',
        mst: '', // Thêm thuộc tính này
        searchQuery: '',
        accounts: [],
        loading: false,
        pagination: {
          page: 1,
          pageSize: 10,
          total: 0,
        },
        isEdit: false,
        currentRecord: {},
        showForm: false,
        formData: {
          mst: '',
          sohieutk: '',
          ma_chitiet: '',
          ten_chitiet: '',
          du_no_dau_ky: 0,
          du_co_dau_ky: 0,
          trang_thai: 1,
          ghi_chu: ''
        },
        rules: {
          mst: [
            { required: true, message: 'Vui lòng nhập MST', trigger: 'blur' }
          ],
          sohieutk: [
            { required: true, message: 'Vui lòng nhập số hiệu tài khoản', trigger: 'blur' }
          ],
          ma_chitiet: [
            { required: true, message: 'Vui lòng nhập mã chi tiết', trigger: 'blur' }
          ],
          ten_chitiet: [
            { required: true, message: 'Vui lòng nhập tên chi tiết', trigger: 'blur' }
          ]
        },
        formLoading: false,
        totalDuNoDauKy: 0, // Thêm thuộc tính này
        totalDuCoDauKy: 0  // Thêm thuộc tính này
      }
    };
  },
  methods: {
    async fetchAccounts() {
      this.loading = true;
      try {
        const payload = {
          table_code: 'tbldmtaikhoan',
          sohieutk: this.searchQuery || undefined,
          ten_tk: this.searchQuery || undefined,
          page: this.pagination.page,
          pageSize: this.pagination.pageSize,
        };
        const res = await service.post(`${baseUrl}/dm/search`, payload);
        console.log('API result:', res);
        this.accounts = (res.data.items || []);
        this.pagination.total = res.data.total || 0;
      } catch (e) {
        console.error('Error fetching data:', e);
        this.accounts = [];
        this.pagination.total = 0;
        this.$message.error('Có lỗi xảy ra khi tải dữ liệu');
      } finally {
        this.loading = false;
      }
    },
    
    handleSearch() {
      this.pagination.page = 1;
      this.fetchAccounts();
    },
    
    handlePageChange(page) {
      this.pagination.page = page;
      this.fetchAccounts();
    },
    
    indexMethod(index) {
      return (this.pagination.page - 1) * this.pagination.pageSize + index + 1;
    },
    
    formatCurrency(value) {
      if (value === null || value === undefined) return '';
      return formatVndAmount(value);
    },
    
    // Form Dialog Methods
    openCreateDialog() {
      this.formDialog = {
        visible: true,
        isEdit: false,
        accountData: {}
      };
    },
    
    openEditDialog(row) {
      this.formDialog = {
        visible: true,
        isEdit: true,
        accountData: { ...row }
      };
    },
    
    handleFormSuccess(data) {
      this.fetchAccounts();
      this.$message.success(this.formDialog.isEdit ? 'Cập nhật thành công' : 'Thêm mới thành công');
    },
    
    handleFormClose() {
      this.formDialog = {
        visible: false,
        isEdit: false,
        accountData: {}
      };
    },
    
    // Detail Dialog Methods
    openDetailDialog(row) {
      this.detailDialog = {
        visible: true,
        accountData: { ...row }
      };
    },
    
    handleDetailClose() {
      this.detailDialog = {
        visible: false,
        accountData: {}
      };
    },
    
    // Disable Method
    async handleDisable(row) {
      try {
        await this.$confirm(
          `Bạn có chắc chắn muốn Hủy kích hoạt tài khoản "${row.ten_tk}" (${row.sohieutk})?`,
          'Xác nhận Hủy kích hoạt',
          {
            confirmButtonText: 'Hủy kích hoạt',
            cancelButtonText: 'Hủy',
            type: 'warning',
            confirmButtonClass: 'el-button--danger'
          }
        );
        
        this.loading = true;
        const payload = {
          table_code: 'tbldmtaikhoan',
          mst: row.mst,
          sohieutk: row.sohieutk,
          trang_thai: 0
        };
        
        await service.post(`${baseUrl}/dm/update-status`, payload);
        this.$message.success('Hủy kích hoạt tài khoản thành công');
        this.fetchAccounts();
      } catch (error) {
        if (error !== 'cancel') {
          console.error('Error disabling account:', error);
          this.$message.error('Có lỗi xảy ra khi Hủy kích hoạt tài khoản');
        }
      } finally {
        this.loading = false;
      }
    },
    
    // Enable Method
    async handleEnable(row) {
      try {
        await this.$confirm(
          `Bạn có chắc chắn muốn kích hoạt tài khoản "${row.ten_tk}" (${row.sohieutk})?`,
          'Xác nhận kích hoạt',
          {
            confirmButtonText: 'Kích hoạt',
            cancelButtonText: 'Hủy',
            type: 'warning',
            confirmButtonClass: 'el-button--success'
          }
        );
        
        this.loading = true;
        const payload = {
          table_code: 'tbldmtaikhoan',
          mst: row.mst,
          sohieutk: row.sohieutk,
          trang_thai: 1
        };
        
        await service.post(`${baseUrl}/dm/update-status`, payload);
        this.$message.success('Kích hoạt tài khoản thành công');
        this.fetchAccounts();
      } catch (error) {
        if (error !== 'cancel') {
          console.error('Error enabling account:', error);
          this.$message.error('Có lỗi xảy ra khi kích hoạt tài khoản');
        }
      } finally {
        this.loading = false;
      }
    },

    // Sub-Account Methods
    openSubAccountDrawer(row) {
      this.subAccountDrawer.visible = true;
      this.subAccountDrawer.showForm = false;
      this.subAccountDrawer.ten_tk = row.ten_tk; // Lưu tên tài khoản cha
      this.subAccountDrawer.sohieutk = row.sohieutk;
      this.subAccountDrawer.mst = row.mst; // Lưu mst tài khoản cha
      this.subAccountDrawer.searchQuery = '';
      this.subAccountDrawer.pagination.page = 1;
      this.fetchSubAccounts();
      this.fetchSubAccountBalance(); // Gọi lấy tổng khi mở drawer
    },
    closeSubAccountDrawer() {
      this.subAccountDrawer.visible = false;
    },
    async fetchSubAccounts() {
      this.subAccountDrawer.loading = true;
      try {
        const payload = {
          table_code: 'tbldmtaikhoan_chitiet',
          sohieutk: this.subAccountDrawer.sohieutk,
          ten_chitiet: this.subAccountDrawer.searchQuery || undefined,
          page: this.subAccountDrawer.pagination.page,
          pageSize: this.subAccountDrawer.pagination.pageSize,
        };
        const res = await service.post(`${baseUrl}/dm/search`, payload);
        this.subAccountDrawer.accounts = (res.data.items || []);
        this.subAccountDrawer.pagination.total = res.data.total || 0;
      } catch (e) {
        this.subAccountDrawer.accounts = [];
        this.subAccountDrawer.pagination.total = 0;
        this.$message.error('Có lỗi xảy ra khi tải tài khoản chi tiết');
      } finally {
        this.subAccountDrawer.loading = false;
      }
    },
    handleSubAccountPageChange(page) {
      this.subAccountDrawer.pagination.page = page;
      this.fetchSubAccounts();
    },
    subAccountIndexMethod(index) {
      return (this.subAccountDrawer.pagination.page - 1) * this.subAccountDrawer.pagination.pageSize + index + 1;
    },
    openSubAccountForm(isEdit, row = {}) {
      this.subAccountDrawer.isEdit = isEdit;
      this.subAccountDrawer.currentRecord = isEdit ? row : {};
      if (isEdit && row) {
        this.subAccountDrawer.formData = {
          mst: row.mst || '',
          sohieutk: row.sohieutk || '',
          ma_chitiet: row.ma_chitiet || '',
          ten_chitiet: row.ten_chitiet || '',
          du_no_dau_ky: row.du_no_dau_ky || 0,
          du_co_dau_ky: row.du_co_dau_ky || 0,
          trang_thai: row.trang_thai != null ? row.trang_thai : 1,
          ghi_chu: row.ghi_chu || ''
        };
      } else {
        this.subAccountDrawer.formData = {
          mst: this.subAccountDrawer.mst || '',
          sohieutk: this.subAccountDrawer.sohieutk || '',
          ma_chitiet: '',
          ten_chitiet: '',
          du_no_dau_ky: 0,
          du_co_dau_ky: 0,
          trang_thai: 1,
          ghi_chu: ''
        };
      }
      this.subAccountDrawer.showForm = true;
      this.$nextTick(() => {
        this.$refs.subAccountForm.clearValidate();
        const box = this.$refs.subFormBox;
        if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    },
    closeSubAccountForm() {
      this.subAccountDrawer.showForm = false;
    },
    async submitSubAccountForm() {
      this.$refs.subAccountForm.validate(async (valid) => {
        if (!valid) return;
        this.subAccountDrawer.formLoading = true;
        try {
          const payload = {
            table_code: 'tbldmtaikhoan_chitiet',
            ...this.subAccountDrawer.formData
          };
          // Convert boolean fields to 1/0 if needed
          payload.trang_thai = this.subAccountDrawer.formData.trang_thai ? 1 : 0;
          if (this.subAccountDrawer.isEdit && this.lockedToYear) Object.assign(payload, storedBalances(this.subAccountDrawer.currentRecord))
          await service.post(`${baseUrl}/dm/upsert`, payload);
          this.$message.success(this.subAccountDrawer.isEdit ? 'Cập nhật thành công' : 'Thêm mới thành công');
          this.subAccountDrawer.showForm = false;
          // Sau khi thêm/sửa thành công, fetch lại sub-accounts, tổng và accounts để cập nhật tổng dư nợ/có
          await this.fetchSubAccounts();
          await this.fetchSubAccountBalance();
          await this.updateMainAccountBalance();
          await this.fetchAccounts();
        } catch (e) {
          this.$message.error('Có lỗi xảy ra khi lưu dữ liệu');
        } finally {
          this.subAccountDrawer.formLoading = false;
        }
      });
    },
    // Thêm method updateMainAccountBalance để cập nhật dư nợ/có đầu kỳ của tài khoản chính
    async updateMainAccountBalance() {
      // After the first book year the parent keeps its opening balance; the server refuses any change.
      await this.lockReady
      if (this.lockedToYear) return
      // Lấy tổng dư nợ/có đầu kỳ từ subAccountDrawer.totalDuNoDauKy và totalDuCoDauKy
      const totalDuNo = this.subAccountDrawer.totalDuNoDauKy;
      const totalDuCo = this.subAccountDrawer.totalDuCoDauKy;
      // Gọi API cập nhật tài khoản chính
      try {
        const payload = {
          table_code: 'tbldmtaikhoan',
          mst: this.subAccountDrawer.formData.mst || (this.subAccountDrawer.accounts[0] && this.subAccountDrawer.accounts[0].mst) || '',
          sohieutk: this.subAccountDrawer.sohieutk,
          du_no_dau_ky: totalDuNo,
          du_co_dau_ky: totalDuCo
        };
        await service.post(`${baseUrl}/dm/taikhoan/update-balance`, payload);
      } catch (e) {
        // Không báo lỗi lên UI, chỉ log
        console.error('Lỗi cập nhật dư nợ/có tài khoản chính:', e);
      }
    },
    handleSubAccountFormSuccess() {
      this.subAccountDrawer.showForm = false;
      this.fetchSubAccounts();
      this.fetchAccounts();
    },
    async fetchSubAccountBalance() {
      try {
        const payload = {
          sohieutk: this.subAccountDrawer.sohieutk,
          table_code: 'tbldmtaikhoan_chitiet'
        };
        const res = await service.post(`${baseUrl}/dm/taikhoan-chitiet/get-balance`, payload);
        console.log('API /dm/taikhoan-chitiet/get-balance result:', res);
        if (res.data) {
          this.subAccountDrawer.totalDuNoDauKy = res.data.du_no_dau_ky || 0;
          this.subAccountDrawer.totalDuCoDauKy = res.data.du_co_dau_ky || 0;
        } else {
          this.subAccountDrawer.totalDuNoDauKy = 0;
          this.subAccountDrawer.totalDuCoDauKy = 0;
        }
      } catch (e) {
        this.subAccountDrawer.totalDuNoDauKy = 0;
        this.subAccountDrawer.totalDuCoDauKy = 0;
      }
    },
    async handleDisableSubAccount(row) {
      try {
        await this.$confirm(
          `Bạn có chắc chắn muốn Hủy kích hoạt tài khoản chi tiết "${row.ten_chitiet}" (${row.ma_chitiet})?`,
          'Xác nhận Hủy kích hoạt',
          {
            confirmButtonText: 'Hủy kích hoạt',
            cancelButtonText: 'Hủy',
            type: 'warning',
            confirmButtonClass: 'el-button--danger'
          }
        );
        this.subAccountDrawer.loading = true;
        const payload = {
          table_code: 'tbldmtaikhoan_chitiet',
          mst: row.mst,
          sohieutk: row.sohieutk,
          ma_chitiet: row.ma_chitiet,
          trang_thai: 0
        };
        await service.post(`${baseUrl}/dm/update-status`, payload);
        this.$message.success('Hủy kích hoạt tài khoản chi tiết thành công');
        this.fetchSubAccounts();
        await this.fetchSubAccountBalance(); // Lấy tổng mới nhất
        await this.updateMainAccountBalance(); // Cập nhật số dư tài khoản cha
        this.fetchAccounts();
      } catch (error) {
        if (error !== 'cancel') {
          this.$message.error('Có lỗi xảy ra khi Hủy kích hoạt tài khoản chi tiết');
        }
      } finally {
        this.subAccountDrawer.loading = false;
      }
    },
    async handleEnableSubAccount(row) {
      try {
        await this.$confirm(
          `Bạn có chắc chắn muốn kích hoạt tài khoản chi tiết "${row.ten_chitiet}" (${row.ma_chitiet})?`,
          'Xác nhận kích hoạt',
          {
            confirmButtonText: 'Kích hoạt',
            cancelButtonText: 'Hủy',
            type: 'warning',
            confirmButtonClass: 'el-button--success'
          }
        );
        this.subAccountDrawer.loading = true;
        const payload = {
          table_code: 'tbldmtaikhoan_chitiet',
          mst: row.mst,
          sohieutk: row.sohieutk,
          ma_chitiet: row.ma_chitiet,
          trang_thai: 1
        };
        await service.post(`${baseUrl}/dm/update-status`, payload);
        this.$message.success('Kích hoạt tài khoản chi tiết thành công');
        this.fetchSubAccounts();
        await this.fetchSubAccountBalance(); // Lấy tổng mới nhất
        await this.updateMainAccountBalance(); // Cập nhật số dư tài khoản cha
        this.fetchAccounts();
      } catch (error) {
        if (error !== 'cancel') {
          this.$message.error('Có lỗi xảy ra khi kích hoạt tài khoản chi tiết');
        }
      } finally {
        this.subAccountDrawer.loading = false;
      }
    }
  },
  computed: {
    lockNote() {
      return firstYearNote(this.lockedToYear)
    },
    // Tổng đã lưu, cộng chênh lệch của dòng đang nhập. Chỉ dòng đang hoạt động được cộng, như máy chủ.
    shownTotals() {
      const drawer = this.subAccountDrawer;
      const stored = { debit: Number(drawer.totalDuNoDauKy) || 0, credit: Number(drawer.totalDuCoDauKy) || 0 };
      if (!drawer.showForm) return { ...stored, unsaved: false };
      const form = drawer.isEdit && this.lockedToYear ? { ...drawer.formData, ...storedBalances(drawer.currentRecord) } : drawer.formData
      // Máy chủ lưu theo mã chi tiết: trùng mã là ghi đè dòng cũ, mã mới là thêm dòng.
      const old = [drawer.currentRecord, ...drawer.accounts].find(row => row && row.ma_chitiet && row.ma_chitiet === form.ma_chitiet);
      const part = (row, key) => row && Number(row.trang_thai) === 1 ? Number(row[key]) || 0 : 0;
      const debit = stored.debit - part(old, 'du_no_dau_ky') + part(form, 'du_no_dau_ky');
      const credit = stored.credit - part(old, 'du_co_dau_ky') + part(form, 'du_co_dau_ky');
      return { debit, credit, unsaved: debit !== stored.debit || credit !== stored.credit };
    },
    totalDuNoDauKy() {
      return this.subAccountDrawer.totalDuNoDauKy;
    },
    totalDuCoDauKy() {
      return this.subAccountDrawer.totalDuCoDauKy;
    }
  },
  created() {
    this.fetchAccounts();
    this.lockReady = loadLockedFirstYear().then(year => { this.lockedToYear = year })
  }
};
</script>

<style scoped>
.taikhoan-container {
  padding: 24px;
}

.el-table .el-tag {
  margin: 0 auto;
}

.el-table .el-button {
  min-width: 70px;
}

.drawer-content-padding {
  padding: 12px 24px 16px;
}

.custom-drawer-title {
  font-size: 20px;
  font-weight: bold;
  margin-top: 0;
  margin-bottom: 10px;
  padding-left: 16px;
}
.custom-drawer-title .sohieutk-highlight {
  color: var(--tb-link);
  font-size: 22px;
  font-weight: bold;
  letter-spacing: 1px;
}
.highlight-ct {
  color: var(--tb-link) !important;
  font-weight: bold;
  font-size: 12px;
  background: transparent !important;
}
/* Tùy chỉnh màu nền và màu chữ cho el-tag info plain nổi bật hơn */
:deep(.el-tag--info.is-plain) {
  /* Chữ thuần màu son, không nền, để không thành nhãn tô màu. */
  background-color: transparent !important;
  color: var(--tb-seal-text) !important;
  border-color: transparent !important;
  padding: 0 !important;
  font-weight: bold;
  font-size: 15px;
}
:deep(.el-drawer__body) {
  padding-top: 0 !important;
}
:deep(.el-drawer__header) {
  display: none !important;
}
:deep(.el-drawer) {
  padding-top: 0 !important;
}
:deep(.el-drawer__wrapper) {
  padding-top: 0 !important;
}
:deep(.el-drawer__container) {
  padding-top: 0 !important;
}
.balance-pagination-row {
  flex-wrap: wrap;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 12px 0 0 0;
  padding: 0 8px;
}
.sub-totals-note {
  margin: 4px 8px 0;
  color: var(--tb-seal-text);
}
.sub-totals {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 32px;
  margin: 0;
}
.sub-totals div {
  display: flex;
  gap: 8px;
  align-items: baseline;
}
.sub-totals dt {
  color: var(--tb-muted);
}
.sub-totals dd {
  margin: 0;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
</style>
<style>
.el-drawer__header {
  margin-bottom: 0 !important;
  padding-bottom: 0 !important;
  height: 0 !important;
  min-height: 0 !important;
}
/* Tiêu đề trong thân khung đè lên nút đóng. */
.sub-drawer .el-drawer__close-btn {
  position: relative;
  z-index: 3;
}
.sub-form-box {
  margin-top: 12px;
  padding: 16px 16px 0;
  background: #fafbfc;
  border-radius: 8px;
}
.sub-form .el-form-item {
  margin-bottom: 14px;
}
/* Nút lưu luôn nằm ở đáy khung, kể cả khi phải cuộn mới hết form. */
.sub-form-actions {
  position: sticky;
  bottom: 0;
  z-index: 2;
  padding: 10px 0;
  background: #fafbfc;
  border-top: 1px solid var(--tb-line);
}
</style>
