// .gitignore, simplified: one file at the repository root, with names, folders, "*", "?" and comments.
// Lines starting with "!" are skipped. A tracked file is never ignored: callers ask only about untracked paths.
import { unreadable } from '../encoding'
import type { Tree } from './model'

type Rule = { pattern: RegExp; anchored: boolean; folderOnly: boolean }

function rule(line: string): Rule | undefined {
  let text = line.replace(/\r$/, '').replace(/\s+$/, '')
  if (!text || text.startsWith('#') || text.startsWith('!')) return undefined
  const folderOnly = text.endsWith('/')
  text = text.replace(/\/+$/, '').replace(/^\*\*\//, '')
  // A slash at the start or in the middle ties the pattern to the repository root.
  const anchored = text.includes('/')
  text = text.replace(/^\//, '')
  if (!text) return undefined
  const source = text.replace(/[.+^${}()|[\]\\]/g, '\\$&').replaceAll('*', '[^/]*').replaceAll('?', '[^/]')
  return { pattern: new RegExp(`^${source}$`), anchored, folderOnly }
}

/** Answers whether a path, relative to the root, is ignored: by its own name or by a folder it sits in. */
export function ignorer(files: Tree): (path: string) => boolean {
  const rules = (files.get('.gitignore') ?? '').split('\n').flatMap((line) => (unreadable(line) ? [] : (rule(line) ?? [])))
  return (path) => {
    const parts = path.split('/').filter(Boolean)
    return parts.some((name, at) => {
      const isFolder = at < parts.length - 1 || path.endsWith('/')
      const prefix = parts.slice(0, at + 1).join('/')
      return rules.some((each) => (isFolder || !each.folderOnly) && each.pattern.test(each.anchored ? prefix : name))
    })
  }
}
