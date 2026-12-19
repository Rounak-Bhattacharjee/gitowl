# GitOwl

Learn git and GitHub by fixing real problems in a simulated terminal.

GitOwl is a small browser game. Each level is an incident at a two-person studio: a mess to untangle, not a command to memorise. You type real commands, see what git did in a picture beside the terminal, and finish each level with the same steps for your own laptop.

It is made for designers, design engineers and product people who use AI coding tools and understand git's ideas, but freeze when it is time to use a terminal.

**Play it: [gitowl.pages.dev](https://gitowl.pages.dev)**

<!-- Add two or three screenshots (light and dark) here after the next deploy. -->

## The levels

Levels come in sets, each counted from 1. Finish a set to get its pin, and share it if you like.

### Rookie: your own work, up to the first push

| Level | What you do |
| --- | --- |
| 1. Where am I? | Find your way around with `pwd`, `ls` and `cd` |
| 2. Tidy up | Make, move and delete files by typing |
| 3. Save point | `git init`, `add` and `commit` |
| 4. Not that one | Commit only two of three changed files |
| 5. Side quest | Make a branch and commit there, leaving `main` alone |
| 6. Wrong branch | Move commits made on `main` by mistake onto a new branch |
| 7. Ship it | Merge a feature into `main` |
| 8. Launch day | Push a branch to a remote |

### Pro: working with a team

| Level | What you do |
| --- | --- |
| 1. Keep it secret | Keep a secret key out of git with `.gitignore` |
| 2. Fresh copy | `git clone` the team repository and get back on your branch |
| 3. Look first | `git fetch`, read the difference, then `git pull` |
| 4. Rejected | Pull a teammate's commit after a refused push |
| 5. Both of us | Resolve a merge conflict |
| 6. Through the front door | Merge through a pull or merge request |
| 7. Mia's comment | Answer review feedback on the same request |
| 8. Red cross | Read a failed check, fix it and push |
| 9. The right commit | Tag the right commit and publish a release |

Some Pro levels let you choose GitHub or GitLab.

There is also a short optional setup chapter before level 1: pick your terminal (Git Bash, PowerShell or Mac Terminal) and practise signing in to GitHub with made-up prompts.

## How it works

- **A simulated terminal.** Commands are parsed as text and run against a small in-memory file system and git model. Nothing touches your real files, your real git, GitHub or GitLab. No real account, password or token is ever asked for.
- **Levels check the result, not the command.** A level passes when the repository ends up in the right state, however you got there.
- **Your progress stays in your browser.** There are no accounts and no backend. Progress, theme, terminal and host choice are saved in `localStorage`, and the Logbook can export and import a progress file.
- **Light and dark.** The game follows your system theme until you pick one.
- **Made to be used on a phone.** Layouts are checked from 375 px up, with keyboard support and reduced-motion support.

## Run it locally

You need a current version of [Node.js](https://nodejs.org/).

```sh
npm install
npm run dev
```

Other commands:

```sh
npm test         # run the test suite
npm run build    # type-check and build to dist/
npm run preview  # serve the built site
```

## Built with

Vite, React and TypeScript, with tests in Vitest. It is a static site with hash routes, so any static host works.

Where things are:

- `src/engine/` is the simulated shell, file system and git (`src/engine/git/`), with tests next to the code.
- `src/levels/` holds the levels: story, starting state, goal, pass check and hints.
- `src/components/` is the interface.
- `src/tokens.css` is the single source for colours, type, spacing and motion in both themes. `src/styles.css` uses only those tokens.
- `src/strings.ts` holds the interface text.

## Credits

Fonts are used under their own open licences, included in `public/licenses/`: Bricolage Grotesque, Jersey 10 and JetBrains Mono. React is MIT. Full notices are in [`public/THIRD-PARTY-NOTICES.txt`](public/THIRD-PARTY-NOTICES.txt).

## Not affiliated

GitOwl is an independent learning game. It is not affiliated with, endorsed by or sponsored by Git, GitHub, GitLab, Microsoft (PowerShell, Windows) or Apple (macOS). Those names are trademarks of their owners and are used only to say what the game teaches. No claim is made over the name "GitOwl".

## Security

See [SECURITY.md](SECURITY.md) to report a problem. The site makes no outside requests and sets no cookies. `public/_headers` holds the security headers for Cloudflare Pages.

## Use at your own risk

The terminal is a simulation. The "Do it for real" panels show real commands for your own machine. Run them in a practice folder, read what they do first, and only at your own risk. Nothing here is a warranty.

## Licence

Code is MIT. The logo, artwork, game text and level content are all rights reserved. See [LICENSE](LICENSE).
