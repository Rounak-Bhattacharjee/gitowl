// code <file>: in real life this opens VS Code. Here it asks the screen to open the file in the editor sheet.
import { strings } from '../strings'
import { locate, type Command } from './commands'

export const code: Command = (context) => {
  // Real VS Code takes options such as -r and --wait; none of them matter here.
  const files = context.args.filter((arg) => !arg.startsWith('-'))
  if (!files.length) return { tips: [strings.simulator.codeNothing] }
  if (files.length > 1) return { tips: [strings.simulator.codeMany] }
  const found = locate(context, files[0])
  if (found.entry?.kind === 'file') return { open: found.path }
  return { tips: [found.entry ? strings.simulator.codeFolder(files[0]) : strings.simulator.codeMissing(files[0])] }
}
