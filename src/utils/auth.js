const profileKey = 'TrustBook-Profile'
// Older builds embedded both bearer tokens in User-Info. End those sessions on upgrade.
for (const key of ['Access-Token','Refresh-Token','User-Info']) localStorage.removeItem(key)

export function getToken() { return localStorage.getItem(profileKey) ? 'session' : '' }
export function removeToken() { localStorage.removeItem(profileKey) }
export function setUser(info) { localStorage.setItem(profileKey, JSON.stringify(info)) }
export function getUser() { return JSON.parse(localStorage.getItem(profileKey) || 'null') }
