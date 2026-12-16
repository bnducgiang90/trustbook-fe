import { shallowMount } from '@vue/test-utils'
import service from '@/utils/request'
import CustomerForm from '@/views/danhmucchung/dm-khachhang/components/CustomerForm.vue'
import CustomerDetail from '@/views/danhmucchung/dm-khachhang/components/CustomerDetail.vue'
import SupplierForm from '@/views/danhmucchung/dm-nha-cungcap/components/SupplierForm.vue'
import SupplierDetail from '@/views/danhmucchung/dm-nha-cungcap/components/SupplierDetail.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({ selectedUnit: () => 'unit' }))

const stubs = ['el-dialog', 'el-form', 'el-form-item', 'el-input', 'el-input-number', 'el-switch', 'el-row', 'el-col', 'el-button', 'el-tag']
const failure = { response: { status: 400, data: { errorMessage: 'Invalid', message: 'Fallback' }}}
const row = { id: 1, mst_kh_ncc: 'M', email: 'a@example.org', tai_khoan: ' 01 ', bank_accounts: [] }
const rows = [{ code: '01', name: 'Primary' }, { code: '02', name: 'Second', is_default: 'true' }]

for (const [type, Form, Detail] of [['customer', CustomerForm, CustomerDetail], ['supplier', SupplierForm, SupplierDetail]]) {
  describe(type, () => {
    let wrapper
    const error = jest.fn()
    const open = async(component, isEdit = true) => {
      const propsData = { visible: true, [type + 'Data']: row }
      if (component === Form) propsData.isEdit = isEdit
      wrapper = shallowMount(component, { propsData, stubs, mocks: { $message: { error }}})
      const vm = wrapper.vm
      if (component === Form) {
        vm.$refs[type + 'Form'].validate = async() => true
        vm.$refs[type + 'Form'].clearValidate = jest.fn()
      }
      await vm.$nextTick()
      return vm
    }
    beforeEach(() => {
      jest.clearAllMocks()
      service.get.mockResolvedValue({ rows, total: 2 })
      service.post.mockResolvedValue({})
    })
    afterEach(() => wrapper.destroy())

    test('loads additional accounts and sends email once with local errors', async() => {
      const vm = await open(Form)
      expect(vm.rules.email[0]).toMatchObject({ type: 'email', max: 254 })
      expect(vm.bankAccountsLoaded).toBe(true)
      expect(service.get).toHaveBeenCalledWith(expect.stringMatching(/portal\/partner_banks$/), expect.objectContaining({ params: expect.objectContaining({ ref: 'M' }), localErrors: true }))
      service.post.mockRejectedValueOnce(failure)
      await vm.handleSubmit()
      expect(service.post).toHaveBeenCalledWith(expect.stringMatching(/dm\/upsert$/), expect.objectContaining({
        email: row.email, bank_accounts: [{ code: '02', name: 'Second', is_default: true, active: true }]
      }), { localErrors: true })
      expect(error).toHaveBeenCalledTimes(1)
      expect(error).toHaveBeenCalledWith('Invalid')
    })
    test('ngừng dùng được tài khoản trên thẻ và tài khoản khác, không xóa dòng nào', async() => {
      service.get.mockResolvedValue({ rows: [{ code: '01', name: 'Primary', is_default: 'true', active: 'true' }, { code: '02', name: 'Second', active: 'true' }, { code: '03', name: 'Old', active: 'false' }], total: 3 })
      const vm = await open(Form)
      expect(service.get.mock.calls[0][1].params.status).toBe('all')
      expect(vm.otherBanks.map(b => b.code)).toEqual(['02', '03'])
      vm.toggleBank(vm.cardBank())
      vm.chooseDefault(vm.otherBanks[0])
      vm.toggleBank(vm.otherBanks[1])
      await vm.handleSubmit()
      expect(service.post.mock.calls[0][1].bank_accounts).toEqual([
        { code: '01', name: '', is_default: false, active: false },
        { code: '02', name: 'Second', is_default: true, active: true },
        { code: '03', name: 'Old', is_default: false, active: true }
      ])
    })
    test('failed load preserves saved banks', async() => {
      service.get.mockRejectedValueOnce({ response: { data: { message: 'Offline' }}})
      const vm = await open(Form)
      expect(error).toHaveBeenCalledTimes(1)
      expect(error).toHaveBeenCalledWith('Offline')
      await vm.handleSubmit()
      expect(service.post.mock.calls[0][1]).not.toHaveProperty('bank_accounts')
    })
    test('pending load does not clear banks', async() => {
      service.get.mockReturnValueOnce(new Promise(() => {}))
      const vm = await open(Form)
      await vm.handleSubmit()
      expect(service.post.mock.calls[0][1]).not.toHaveProperty('bank_accounts')
    })
    test('new partner includes only additional accounts', async() => {
      const vm = await open(Form, false)
      vm.form.tai_khoan = '01'
      vm.additionalBanks = rows
      await vm.handleSubmit()
      expect(service.get).not.toHaveBeenCalled()
      expect(service.post.mock.calls[0][1].bank_accounts).toEqual([{ code: '02', name: 'Second', is_default: true, active: true }])
    })
    test('detail shows email and saved additional accounts', async() => {
      await open(Detail)
      expect(wrapper.text()).toContain(row.email)
      expect(wrapper.text()).toContain('Second')
      expect(wrapper.text()).not.toContain('Primary')
      expect(service.get.mock.calls[0][1].localErrors).toBe(true)
    })
  })
}
