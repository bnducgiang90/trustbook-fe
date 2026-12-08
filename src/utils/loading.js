import Vue from 'vue'

// Requests to the API that the person is waiting for. The indicator shows only when one takes longer than
// DELAY, so quick answers do not flash it. Requests marked { background: true } (menu counters, banners)
// are not counted.
export const DELAY = 300
export const loading = Vue.observable({ visible: false, writing: false })
let reads = 0
let writes = 0
let timer = null

function update() {
  const total = reads + writes
  loading.writing = writes > 0
  if (!total) {
    clearTimeout(timer)
    timer = null
    loading.visible = false
  } else if (!loading.visible && !timer) {
    timer = setTimeout(() => {
      timer = null
      loading.visible = reads + writes > 0
    }, DELAY)
  }
}

export function beginRequest(config) {
  if (!config || config.background || config.trackedLoading) return
  config.trackedLoading = (config.method || 'get').toLowerCase() === 'get' ? 'read' : 'write'
  if (config.trackedLoading === 'read') reads++
  else writes++
  update()
}

export function endRequest(config) {
  if (!config || !config.trackedLoading) return
  if (config.trackedLoading === 'read') reads = Math.max(0, reads - 1)
  else writes = Math.max(0, writes - 1)
  config.trackedLoading = ''
  update()
}
