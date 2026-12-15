/** Keep the originating list and its URL filters with the detail entry. */
export function listDetailUrl(
  detailPath: string,
  listPath: string,
  { keepListQuery = false } = {},
) {
  if (window.location.pathname !== listPath) return detailPath
  const target = new URL(detailPath, window.location.origin)
  if (keepListQuery) {
    for (const [key, value] of new URLSearchParams(window.location.search)) {
      if (!target.searchParams.has(key)) target.searchParams.set(key, value)
    }
  }
  target.searchParams.set('returnTo', listPath + window.location.search)
  return target.pathname + target.search
}

export function detailListUrl(defaultPath: string, ...alternates: string[]) {
  const value = new URLSearchParams(window.location.search).get('returnTo')
  if (!value) return defaultPath
  const path = value.split(/[?#]/, 1)[0]
  if (![defaultPath, ...alternates].includes(path)) return defaultPath
  const target = new URL(value, window.location.origin)
  return target.pathname + target.search
}
