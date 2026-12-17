// Windows PowerShell 5.1 writes UTF-16 with ">" and ">>", and git cannot read a .gitignore saved that way.
// gitowl models this for .gitignore only: each line written that way carries an invisible mark.
const MARK = '\uFEFF'

export const asUtf16 = (text: string) => text.replace(/^(?=.)/gm, MARK)
export const isUtf16 = (text: string) => text.startsWith(MARK)
/** Git cannot read such a line. */
export const unreadable = (line: string) => line.includes(MARK)
/** What a person sees when they open the file. */
export const plainText = (text: string) => text.replaceAll(MARK, '')
