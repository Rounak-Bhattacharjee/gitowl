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
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/level-dark.webp">
  <img src="docs/readme/level-light.webp" alt="Level 6, Wrong branch: the terminal shows git log with two newsletter commits on main, and the graph beside it shows where main points.">
</picture>

Each level gives you a repository with a problem in it: commits on the wrong branch, a push that was rejected, a merge conflict. You fix it by typing git commands into a simulated terminal. A diagram beside the terminal shows what each command changed in your files, the staging area and the commit history.

It is for designers, product managers and others who use AI coding tools and roughly know what git does, but have never used it from a terminal.

## Why I made this

For a long time, my git workflow was copy and paste. An AI assistant would commit something, git would answer with a wall of text I couldn't read, and I'd paste in whatever command Stack Overflow or the assistant suggested and hope it didn't make things worse.

Tutorials didn't help. They were written for people who already live in a terminal, and their examples were tidy little repositories, nothing like the mess I was actually in.

So I made the thing I wanted: git's real messages, room to make real mistakes, and a picture of what just happened, somewhere nothing you break is real. If you've ever pasted a git command and held your breath, GitOwl is for you.

## How a level works

1. Read the ticket. The game is set in a two-person web studio, and Mia, who runs it, explains what went wrong.
2. Type commands in Git Bash, PowerShell or the Mac Terminal. Output and error messages follow real git.
3. Press **Check it**. The game checks the state of the repository, not the commands you typed, so any route that works passes. Three hints are there if you need them.
4. Open **Do it for real** for the same steps on your own computer.

## Levels

Rookie and Pro are playable. Master, 10 levels, is in progress.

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

**Pro**, 9 levels: working with a team on GitHub or GitLab.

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

There is no account and no backend. Everything runs in your browser, progress is saved on your device, and nothing you type is sent anywhere.

## Run it locally

GitOwl is a static site built with React, TypeScript and Vite. The shell and git are simulated in TypeScript, so no real git runs. You need Node.js 22.12 or later.

```sh
npm install
npm run dev
```

```sh
npm test                 # unit tests
npx playwright install   # once, for the browser tests
npm run e2e              # browser tests
npm run build            # type-check and build to dist/
```

The simulated shell and git live in `src/engine/`, the levels in `src/levels/`, the interface in `src/components/` and the browser tests in `e2e/`. Colours, type and spacing come from `src/tokens.css`.

## Licence and credits

The code is MIT. The logo, artwork, game text and level designs are all rights reserved. See [LICENSE](LICENSE).

Fonts: Bricolage Grotesque, Jersey 10 and JetBrains Mono, under the SIL Open Font License. Notices are in [`public/THIRD-PARTY-NOTICES.txt`](public/THIRD-PARTY-NOTICES.txt).

The "Do it for real" steps are real commands for your own machine. Read them first and try them in a practice folder.

GitOwl is an independent project, not affiliated with Git, GitHub, GitLab, Microsoft or Apple. To report a security problem, see [SECURITY.md](SECURITY.md).
