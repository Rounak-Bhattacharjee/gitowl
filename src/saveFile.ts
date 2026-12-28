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

/** Not a design value: a browser that asks where to save opens its window within this time. */
const WINDOW_OPENS_WITHIN_MS = 1200

type Picker = (options: { suggestedName: string }) => Promise<{ createWritable: () => Promise<{ write: (blob: Blob) => Promise<void>; close: () => Promise<void> }> }>

/**
 * Saves a file and answers once the player is done with it: true when saved, false when they cancelled.
 * Chrome and Edge tell the page how it went. Other browsers do not, so there it waits for a "where to save" window,
 * if one opens, to close again; a cancel in that window cannot be seen.
 */
export async function saveFileAndWait(blob: Blob, name: string): Promise<boolean> {
  const { showSaveFilePicker } = window as { showSaveFilePicker?: Picker }
  if (showSaveFilePicker) {
    try {
      const file = await (await showSaveFilePicker.call(window, { suggestedName: name })).createWritable()
      await file.write(blob)
      await file.close()
      return true
    } catch (error) {
      const reason = error instanceof DOMException ? error.name : ''
      if (reason === 'AbortError') return false
      // Not allowed on this page: save it the plain way below.
      if (reason !== 'SecurityError') throw error
    }
  }
  const closed = windowClosed()
  saveFile(blob, name)
  await closed
  return true
}

/** Resolves when the page has the focus back after a window took it, or shortly after when none did. */
function windowClosed() {
  return new Promise<void>((resolve) => {
    const none = setTimeout(end, WINDOW_OPENS_WITHIN_MS)
    const opened = () => {
      clearTimeout(none)
      window.addEventListener('focus', end, { once: true })
    }
    function end() {
      window.removeEventListener('blur', opened)
      resolve()
    }
    window.addEventListener('blur', opened, { once: true })
  })
}
