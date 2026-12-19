import { levels, PUSH_LEVEL } from './levels'

/** The addresses the app answers to. Anything else gets the not-found screen instead of a silent homepage. */
export function isKnownAddress(pathname: string, hash: string): boolean {
  if (pathname !== '/' && pathname !== '/index.html') return false
  // A hash without a slash is a section of the homepage.
  if (!hash.startsWith('#/') || hash === '#/') return true
  const level = /^#\/(?:level|logbook)\/(\d+)$/.exec(hash)
  if (level) return levels.some((each) => each.id === Number(level[1]))
  const setup = /^#\/setup\/(?:terminal|github)(?:\/(\d+|logbook))?$/.exec(hash)
  if (setup) return setup[1] === undefined || setup[1] === 'logbook' || Number(setup[1]) === PUSH_LEVEL.id
  return ['#/logbook', '#/learn', '#/learn/faq', '#/privacy'].includes(hash)
}
