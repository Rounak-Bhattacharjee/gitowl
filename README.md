<p align="center">
  <a href="https://gitowl.pages.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-on-dark.webp">
      <img src="docs/readme/logo-on-light.webp" alt="GitOwl" width="220">
    </picture>
  </a>
</p>

<p align="center">
  A browser game for learning git and GitHub in a simulated terminal.
</p>

<p align="center">
  <a href="https://gitowl.pages.dev"><b>Play in your browser</b></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://github.com/Rounak-Bhattacharjee/gitowl/issues">Report a bug</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/home-dark.webp">
  <img src="docs/readme/home-light.webp" alt="The GitOwl homepage. The headline says Learn git by fixing it, beside a sample ticket with git commands in a terminal. Further down, the level map starts with levels 1 to 4.">
</picture>

## What it is

GitOwl teaches git through problems you solve: commits on the wrong branch, a push that was rejected, a merge conflict. You type the commands into a simulated terminal. A diagram beside the terminal shows what each command changed in your files, the staging area and the commit history.

It is for designers, product managers and others who use AI coding tools and understand what git does, but freeze when it is time to use a terminal.

## How a level works

1. Read the ticket. The game is set in a two-person web studio, and Mia, who runs it, explains what went wrong.
2. Type commands in Git Bash, PowerShell or the Mac Terminal. Output and errors are modelled on real git, `gh` and `glab`.
3. Press **Check it**. The game checks the state of the repository, not the commands you typed, so any route that works passes. Three hints are there if you need them.
4. Open **Do it for real** for the same steps on your own computer.

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/level-dark.webp">
    <img src="docs/readme/level-light.webp" alt="Level 6, Wrong branch. The terminal shows git log with two newsletter commits on main, and the graph beside it shows the commit history.">
  </picture>
</p>

Before level 1 there is a short, optional setup: choose your terminal and practise signing in to GitHub with made-up prompts.

It comes in light and dark, works with a keyboard alone and respects reduced motion.

## On a phone

The phone version is built for touch, with its own level screen.

- Tap words to build a command. Open the keyboard only when you want to type, such as a commit message.
- Mia's note and the repository picture open as sheets. Drag one down to close it.
- The goal, the terminal and the buttons fit on one screen.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/phone-note-dark.webp">
    <img src="docs/readme/phone-note-light.webp" alt="Level 6 on a phone. Mia's note is open as a sheet, with the problem, the goals and a Start button." width="30%">
  </picture>
  &nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/phone-words-dark.webp">
    <img src="docs/readme/phone-words-light.webp" alt="The same level with the terminal. The command line reads git, and buttons below it offer log, status, branch, reset and switch." width="30%">
  </picture>
  &nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/phone-graph-dark.webp">
    <img src="docs/readme/phone-graph-light.webp" alt="The repository picture open as a sheet over the level, showing the commit graph." width="30%">
  </picture>
</p>

## Levels

Rookie and Pro are playable. Master, 10 levels, is planned.

**Rookie**, 8 levels: your own work, up to your first push.

| Level | You |
| --- | --- |
| 1. Where am I? | find your way with `pwd`, `ls` and `cd` |
| 2. Tidy up | make, move and delete files |
| 3. Save point | `git init`, `add` and `commit` |
| 4. Not that one | commit two of three changed files |
| 5. Side quest | commit on a branch and leave `main` alone |
| 6. Wrong branch | move commits made on `main` by mistake to a new branch |
| 7. Ship it | merge a feature into `main` |
| 8. Launch day | push a branch to a remote |

**Pro**, 9 levels: working with a team on GitHub, with a GitLab version from level 6.

| Level | You |
| --- | --- |
| 1. Keep it secret | keep a key out of git with `.gitignore` |
| 2. Fresh copy | `git clone` the team repository |
| 3. Look first | `git fetch`, read the difference, then `git pull` |
| 4. Rejected | pull a teammate's commit after a refused push |
| 5. Both of us | resolve a merge conflict |
| 6. Through the front door | merge through a pull or merge request |
| 7. Mia's comment | answer review feedback |
| 8. Red cross | read a failed check, fix it and push |
| 9. The right commit | tag a commit and publish a release |

Finishing a set earns its pin, a small badge you can share.

## Privacy

There is no account, no backend and nothing to install. Everything runs in your browser.

- Progress, theme and terminal choice are saved on your device, in your browser's local storage. The Logbook can export and import them as a file.
- The site makes no outside requests and sets no cookies. Nothing you type is sent anywhere.
- The sign-in, team repository, pull requests, checks and releases are simulations with made-up accounts. GitOwl never asks for a real password, token or key.

## Run it locally

GitOwl is a static site built with React, TypeScript and Vite. The shell and git are simulated in TypeScript, so no real git runs. You need Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

```sh
npm test                 # unit tests
npx playwright install   # once, for the browser tests
npm run e2e              # browser tests
npm run build            # type-check and build to dist/
npm run preview          # serve the built site
```

The simulated shell and git live in `src/engine/`, the levels in `src/levels/`, the interface in `src/components/` and the browser tests in `e2e/`. Interface text is in `src/strings.ts`, and colours, type and spacing come from `src/tokens.css`.

## Licence and credits

The code is MIT. The logo, artwork, game text and level designs are all rights reserved. See [LICENSE](LICENSE).

Fonts: Bricolage Grotesque, Jersey 10 and JetBrains Mono, under the SIL Open Font License. Notices are in [`public/THIRD-PARTY-NOTICES.txt`](public/THIRD-PARTY-NOTICES.txt).

The "Do it for real" steps are real commands for your own machine. Read them first and try them in a practice folder.

GitOwl is an independent learning game. It is not affiliated with, endorsed by or sponsored by Git, GitHub, GitLab, Microsoft or Apple. Git, GitHub, GitLab, PowerShell, Windows and macOS belong to their owners and are named only to say what the game teaches.

To report a security problem, see [SECURITY.md](SECURITY.md).
