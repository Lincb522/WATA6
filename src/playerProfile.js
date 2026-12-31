// Preserve existing players on the same origin across the WATA6 rename.
// Never overwrite a newer selection or erase data used by an older, open tab.
export function readProfile(key) {
  const current = localStorage.getItem(key)
  if (current !== null) return current
  const previous = localStorage.getItem(key.replace(/^wata6\./, 'watg6.'))
  if (previous !== null) {
    try { localStorage.setItem(key, previous) } catch {}
  }
  return previous
}
