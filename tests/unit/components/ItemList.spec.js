import { shallowMount } from '@vue/test-utils'
import PortalTable from '@/views/portal/PortalTable'
import { voucherContext } from '@/views/portal/voucher-session'
import { buildExportPackage } from '@/utils/trial-watermark'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({
  voucherContext: jest.fn(),
  registerWorkGuard: jest.fn(),
  releaseWorkGuard: jest.fn()
}))
jest.mock('@/utils/trial-watermark', () => ({
  isTrialWatermarkRequired: () => false,
  buildExportPackage: jest.fn()
}))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const thisYear = new Date().getFullYear()

// GET /api/portal/items as the server returns it.
function card(n, extra = {}) {
  const code = 'VT' + String(n).padStart(3, '0')
  return { id: 'id-' + n, code, name: 'Vật tư ' + n, groupId: 'g1', groupCode: 'NVL', category: 'NVL', uom: 'kg',
    accounts: ['1521', '1561'], available: '1234.5', openingKnown: true, version: 0, ...extra }
}
function serve(cards) {
  request.get.mockImplementation(async(url, { params }) => {
    const size = Math.min(100, params.size || 30)
    const page = params.page || 1
    return { total: cards.length, page, size, items: cards.slice((page - 1) * size, page * size), groups: [] }
  })
}

async function open(query = {}) {
  const wrapper = shallowMount(PortalTable, {
    sync: false,
    propsData: { view: 'items' },
    directives: { loading: () => {} },
    stubs: ['router-link', 'el-dropdown', 'el-dropdown-menu', 'el-dropdown-item', 'el-button', 'el-table', 'el-table-column', 'el-dialog'],
    mocks: {
      $route: { fullPath: '/portal/items', path: '/portal/items', query, meta: { portal: 'items' }},
      $router: { push: jest.fn(), replace: jest.fn(), resolve: jest.fn(() => ({ href: '', route: { fullPath: '/portal/items' }})) },
      $message: { success: jest.fn(), error: jest.fn(), info: jest.fn() }
    }
  })
  await flush()
  return wrapper
}

beforeEach(() => {
  jest.clearAllMocks()
  voucherContext.mockReturnValue({ owner: '7', mst: '0101', year: String(thisYear) })
  buildExportPackage.mockResolvedValue({ blob: {}, downloadName: 'items.csv', watermarked: false })
  window.URL.createObjectURL = jest.fn(() => '#')
  window.URL.revokeObjectURL = jest.fn()
})

describe('Danh mục vật tư hàng hóa (/portal/items)', () => {
  test('shows the item cards the server returns instead of staying on loading', async() => {
    serve([card(1)])
    const wrapper = await open()
    expect(wrapper.vm.loading).toBe(false)
    expect(wrapper.vm.error).toBe('')
    expect(wrapper.vm.total).toBe(1)
    expect(wrapper.vm.context).toBe('0101')
    expect(wrapper.vm.rows).toEqual([{ code: 'VT001', name: 'Vật tư 1', category: 'NVL', account: '1521, 1561', unit: 'kg', available: '1234.5' }])
    expect(wrapper.vm.fields).toEqual(['code', 'name', 'category', 'account', 'unit', 'available'])
    expect(wrapper.vm.actions).toEqual([['Quản lý vật tư', '/dm-vatu-hanghoa']])
    wrapper.destroy()
  })

  test('leaves the stock blank when the item has no confirmed opening balance', async() => {
    serve([card(1, { available: '-3', openingKnown: false })])
    const wrapper = await open()
    expect(wrapper.vm.rows[0].available).toBeNull()
    expect(wrapper.text()).toContain('chưa có số tồn đầu năm')
    wrapper.destroy()
  })

  test('searches and pages with the parameters the server reads', async() => {
    serve(Array.from({ length: 30 }, (_, i) => card(i + 1)))
    const wrapper = await open({ search: 'thép', page: '2' })
    expect(request.get).toHaveBeenCalledWith('/portal/items', { params: { q: 'thép', page: 2, size: 25 }, localErrors: true })
    expect(wrapper.vm.rows.map(row => row.code)).toEqual(['VT026', 'VT027', 'VT028', 'VT029', 'VT030'])
    wrapper.destroy()
  })

  test('counts the stock of an earlier working year up to the end of that year', async() => {
    voucherContext.mockReturnValue({ owner: '7', mst: '0101', year: String(thisYear - 1) })
    serve([card(1)])
    const wrapper = await open()
    expect(request.get.mock.calls[0][1].params.date).toBe((thisYear - 1) + '-12-31')
    wrapper.destroy()
  })

  test('exports every item although the server gives at most 100 per page', async() => {
    serve(Array.from({ length: 230 }, (_, i) => card(i + 1)))
    const wrapper = await open()
    await wrapper.vm.download()
    const lines = buildExportPackage.mock.calls[0][0].csvContent.split('\r\n')
    expect(lines).toHaveLength(231)
    expect(lines[230]).toContain('VT230')
    expect(buildExportPackage.mock.calls[0][0].baseName).toBe('items-0101')
    wrapper.destroy()
  })

  test('says it could not load when the answer has no item list', async() => {
    request.get.mockResolvedValue({ rows: [] })
    const wrapper = await open()
    expect(wrapper.vm.loading).toBe(false)
    expect(wrapper.vm.error).toBe('Không tải được dữ liệu.')
    wrapper.destroy()
  })
})
