/** Not a design value: how long a saved file's link stays alive for the browser to save it. */
const FREE_FILE_AFTER_MS = 10_000

/** Hands the browser a file to save. In the page and freed a little later: Firefox and Safari can drop a download whose link is freed at once. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), FREE_FILE_AFTER_MS)
}
