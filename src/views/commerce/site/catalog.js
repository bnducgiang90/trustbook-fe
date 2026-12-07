import request from '@/utils/request'

// One catalog request per page load, shared by the layout notice and the pricing cards.
let pending = null
export function loadCatalog() {
  if (!pending) {
    pending = request.get('/commerce/catalog', { localErrors: true }).catch(error => {
      pending = null
      throw error
    })
  }
  return pending
}

// Prices are illustrative until Finance publishes a non-UAT offer version for every enabled plan.
export function isIllustrative(rows) {
  return !rows || rows.length === 0 || rows.some(row => String(row.version || '').toLowerCase().startsWith('uat'))
}

export function resetCatalogCache() { pending = null }
