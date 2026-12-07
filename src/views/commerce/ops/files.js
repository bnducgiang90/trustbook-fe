import request from '@/utils/request'

// Evidence files need the sign-in, so they are fetched as blobs and shown from memory.
export async function fileUrl(id) {
  const blob = await request.get('/commerce/files/' + id, { localErrors: true, params: { view: 1 }, responseType: 'blob', timeout: 60000 })
  return { url: URL.createObjectURL(blob), type: blob.type }
}

export async function openFile(id) {
  const { url } = await fileUrl(id)
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
