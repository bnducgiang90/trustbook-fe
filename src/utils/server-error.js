// A 5xx answer carries no message for the user; a 401 is the only sign that the session ended.
export const SERVER_ERROR_TEXT = 'Máy chủ đang gặp lỗi. Thử lại sau ít phút. Nếu vẫn lỗi, hãy báo cho TrustBook.'

export const isServerError = error => Boolean(error && error.response && error.response.status >= 500)
