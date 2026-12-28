# Security

GitOwl is a static browser game. It has no accounts and no backend, the game sets no cookies, and it makes no network requests of its own. Everything you type runs in a simulation inside your browser.

## Report a problem

Please use GitHub's private vulnerability reporting:

1. Open the [Security tab](https://github.com/Rounak-Bhattacharjee/gitowl/security) of this repository.
2. Choose **Report a vulnerability** and describe what you found and how to reproduce it.

Please do not open a public issue for a security problem. This is a small free project run by one person, so I cannot promise a deadline, but I read every report.

## What counts

- A way to run script in someone else's browser (for example through the Import file or the typed commands).
- A request the page makes to another site, or any data leaving the browser without the player pressing Copy, Export, Share, Download or Send on GitHub.
- A weakness in the headers in `public/_headers`.

## Not in scope

- The simulated terminal accepting or rejecting a command. It is a game, not real git.
- Anything that needs control of the player's own browser or device.
