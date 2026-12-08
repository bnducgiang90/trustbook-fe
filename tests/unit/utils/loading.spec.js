import { loading, beginRequest, endRequest, DELAY } from '@/utils/loading'

describe('loading indicator', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('shows only for a request slower than the delay, and hides when every request is answered', () => {
    const quick = { method: 'get' }
    beginRequest(quick)
    endRequest(quick)
    jest.advanceTimersByTime(DELAY + 10)
    expect(loading.visible).toBe(false)

    const a = { method: 'get' }
    const b = { method: 'post' }
    beginRequest(a)
    beginRequest(b)
    jest.advanceTimersByTime(DELAY + 10)
    expect(loading.visible).toBe(true)
    expect(loading.writing).toBe(true)
    endRequest(b)
    expect(loading.writing).toBe(false)
    expect(loading.visible).toBe(true)
    endRequest(a)
    expect(loading.visible).toBe(false)
  })

  it('ignores background requests and counts a request once', () => {
    const counter = { method: 'get', background: true }
    beginRequest(counter)
    jest.advanceTimersByTime(DELAY + 10)
    expect(loading.visible).toBe(false)
    const page = { method: 'get' }
    beginRequest(page)
    beginRequest(page)
    jest.advanceTimersByTime(DELAY + 10)
    endRequest(page)
    endRequest(page)
    expect(loading.visible).toBe(false)
  })
})
