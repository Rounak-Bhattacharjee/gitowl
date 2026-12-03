// One story across the levels: you are the new designer at a two-person studio, building the Juniper Bakery site with Mia.
// Every level starts where the last one left the project, so the same folder and history carry through.
import { HOME } from './setup'

export const SITE = `${HOME}/projects/juniper-bakery`
/** The project as the home folder sees it, for `build`. */
export const IN_SITE = 'projects/juniper-bakery'

export const IDEAS = 'Photo of the morning bake\nOpening hours in the footer\n'
export const CURRENT_BRIEF = 'Brief v2: Juniper Bakery site.\nHome, menu and pricing. Launch in two weeks. Questions to Mia.\n'

/** The project after L2, when it is tidy: this is what L3 puts under git. */
export const SITE_FILES: Record<string, string> = {
  'index.html': '<h1>Juniper Bakery</h1>\n',
  'style.css': 'body { font-family: serif; }\n',
  'menu.js': 'const menu = []\n',
  'brief-v2.md': CURRENT_BRIEF,
  'notes/README.md': 'Notes for the Juniper Bakery site.\n',
  'notes/todo.md': '',
  'notes/ideas.txt': IDEAS,
}

/** SITE_FILES placed under the home folder, for `build`. */
export const siteFiles = (): Record<string, string> =>
  Object.fromEntries(Object.entries(SITE_FILES).map(([path, content]) => [`${IN_SITE}/${path}`, content]))

/** Lines added in L4. menu.js is not ready: its prices are placeholders. */
export const MENU_WORK = {
  'index.html': '<a href="/menu">Menu</a>',
  'style.css': '.menu { color: saddlebrown; }',
  'menu.js': '// WIP: prices are placeholders, do not commit yet',
}

export const FIRST = 'First version'
export const MENU = 'Add menu link and styles'
export const PRICING_COMMIT = 'Add pricing page'
export const NEWSLETTER = ['Add newsletter styles', 'Add newsletter form']

/** History as commands, run by `build` before the player arrives. Each level adds to the one before. */
export const history = {
  /** L3's result. */
  first: ['git init', 'git add .', `git commit -m "${FIRST}"`],
  /** L4's result: the two finished files committed. */
  menu: [`echo '${MENU_WORK['index.html']}' >> index.html`, `echo '${MENU_WORK['style.css']}' >> style.css`, `git commit -am "${MENU}"`],
  /** L5's result: the pricing page on its own branch, back on main. */
  pricing: [
    'git switch -c pricing',
    'echo "<h1>Pricing</h1>" > pricing.html',
    'echo "<p>Bread box: 12 a week.</p>" >> pricing.html',
    'git add pricing.html',
    `git commit -m "${PRICING_COMMIT}"`,
    'git switch main',
  ],
}
