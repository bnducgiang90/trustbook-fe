jest.mock('@/store', () => ({ getters: { token: 'signed-in' }}))
jest.mock('@/utils/work-unit', () => ({ delegatedUnit: () => '0101010101', selectedYear: () => 2026 }))
jest.mock('element-ui', () => ({ MessageBox: {}, Message: jest.fn() }))

import service from '@/utils/request'
import { setSampleContext, clearSampleContext } from '@/views/commerce/trial/sample-context'

const scope = (config) => service.interceptors.request.handlers[0].fulfilled({ headers: {}, ...config })

describe('selected unit header', () => {
  it('reaches catalog calls written with the API prefix or a full address', () => {
    for (const url of ['/api/dm/search', '/api/dm/upsert', 'http://localhost:8081/api/dm/update-status', '/dm/accounts', '/portal/units']) {
      const config = scope({ url, method: 'post' })
      expect(config.headers['X-Portal-Unit']).toBe('0101010101')
      expect(config.headers['X-Portal-Year']).toBe(2026)
    }
  })

  it('stays off commerce calls and unit discovery', () => {
    expect(scope({ url: '/commerce/workspaces', method: 'get' }).headers['X-Portal-Unit']).toBeUndefined()
    expect(scope({ url: '/portal/access/units', method: 'get' }).headers['X-Portal-Unit']).toBeUndefined()
    expect(scope({ url: '/api/cate/get-tables', method: 'get' }).headers['X-Portal-Unit']).toBeUndefined()
  })

  it('QA-07: sends X-Portal-Sample and omits X-Portal-Unit in sample mode', () => {
    setSampleContext({ workspaceId: 'w1', sampleId: 'smp-1', token: 'sample-token-123' })
    try {
      for (const url of ['/portal/dashboard', '/portal/documents', '/dm/accounts', '/purchases/0101/2026-03']) {
        const config = scope({ url, method: 'get', headers: { 'X-Portal-Unit': 'should-be-cleared' }})
        expect(config.headers['X-Portal-Sample']).toBe('sample-token-123')
        expect(config.headers['X-Portal-Unit']).toBeUndefined()
      }
    } finally {
      clearSampleContext()
    }
    expect(scope({ url: '/portal/dashboard', method: 'get' }).headers['X-Portal-Unit']).toBe('0101010101')
    expect(scope({ url: '/portal/dashboard', method: 'get' }).headers['X-Portal-Sample']).toBeUndefined()
  })
})
