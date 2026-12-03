// All player-facing text. Output copied from real shells and git lives in src/engine, because it must match them word for word.
export const strings = {
  header: {
    logoAlt: 'GitOwl',
    xp: 'XP',
    streak: 'Streak',
    repoLink: 'GitHub',
    repoLinkLabel: 'GitOwl source code on GitHub',
  },
  story: {
    heading: 'What happened',
    goalsHeading: 'Done when',
    notDone: 'Not done:',
    show: (done: number, total: number) => `Goals ${done}/${total}`,
    hide: 'Hide goals',
  },
  terminal: {
    heading: 'Terminal',
    shell: 'Git Bash',
    outputLabel: 'Terminal output',
    chipsLabel: 'Command shortcuts',
  },
  real: {
    summary: 'Do it for real',
    body: 'Steps for practising this fix on your own machine come after you clear the level. Use a practice repository, not your real work.',
  },
  repo: {
    short: 'Repo:',
    heading: 'Repository now',
    show: 'Show repo',
    hide: 'Hide repo',
    open: 'Open',
    close: 'Close',
    working: 'Working folder',
    staging: 'Staging area',
    changed: 'What changed',
    clean: 'Clean. No uncommitted changes.',
    empty: 'Empty. Nothing is staged.',
    nothingChanged: 'Nothing yet.',
  },
  actions: {
    hint: (left: number) => `Hint (${left})`,
    hintName: 'Hint',
    check: 'Check it',
    preview: 'Preview: commands and checks don’t run yet.',
    notYet: (name: string) => `“${name}” doesn’t work in this preview yet.`,
  },
  simulator: {
    scope: 'gitowl simulates git and basic file commands.',
    operator: (operator: string) => `gitowl runs one command at a time, so “${operator}” isn’t supported.`,
    placeholder: (placeholder: string) => `${placeholder} is a placeholder. Replace it, including < and >, with a real value.`,
    powershellTouch: (name: string) => `PowerShell has no touch command. To make an empty file, use: New-Item ${name}`,
    gitCommands: (names: readonly string[]) => `gitowl simulates these git commands: ${names.join(', ')}.`,
    gitNotSimulated: (name: string) => `git ${name} is a real command, but gitowl doesn’t simulate it yet.`,
    gitOptions: (command: string) => `gitowl simulates the common options of git ${command} only.`,
    commitMessage: 'Real git would open a text editor for the message here. In gitowl, add the message with -m, for example: git commit -m "Add signup form"',
    mergeEditor: 'Real git opens a text editor here with the message “Merge branch …”. Save and close it to finish the merge.',
    mergeConflict: (files: readonly string[]) =>
      `Both branches changed ${files.join(', ')}. That makes a merge conflict, which gitowl doesn’t simulate yet. Nothing was changed.`,
    checkoutBranches: 'gitowl uses git checkout for branches only. To undo changes to a file, use git restore <file>.',
    diffRevision: 'gitowl’s git diff shows your uncommitted changes only: use git diff, or git diff --staged.',
  },
  levels: {
    l1: {
      title: 'Level 1: Where am I?',
      report: 'A teammate says the brief is somewhere in the projects folder. Find it and stand in the folder that holds it.',
      goals: ['You are in the folder that holds brief.md'],
      hints: [
        'The terminal always stands in one folder. Ask where you are, then look at what is in it.',
        'ls lists what is in a folder. cd followed by a folder name steps into it, and cd .. steps back out. Keep looking until you see brief.md.',
        'The brief is in projects, then website, then docs. One cd can take the whole path:',
      ],
      debrief:
        'pwd tells you where you are, ls shows what is there, and cd moves you. Many terminal mistakes happen in the wrong folder, so check with pwd before any command that changes things.',
      realWorld: [
        'Open a terminal on your computer.',
        'Type pwd to see which folder you are in.',
        'Type ls to see what is inside it.',
        'Use cd to step into a folder, and cd .. to step back out.',
      ],
    },
    l2: {
      title: 'Level 2: Spring cleaning',
      report: 'The new launch folder is messy and has no notes. Tidy it and leave notes the team can read.',
      goals: [
        'A notes folder exists',
        'notes/README.md says what the folder is for',
        'A blank notes/todo.md is ready for tasks',
        'ideas.txt is inside notes',
        'Only the current brief is left',
      ],
      hints: [
        'Make the folder first, then the files inside it. Read both briefs before deleting anything: rm skips the bin, so there is no undo.',
        'mkdir makes a folder, touch makes a blank file, echo "text" > file writes one, mv moves, rm deletes, cat reads.',
        'brief.md says it was replaced, so it is the one to delete. Then:',
      ],
      powershellHints: [
        'Make the folder first, then the files inside it. Read both briefs before deleting anything: rm skips the Recycle Bin, so there is no undo.',
        'mkdir makes a folder, New-Item makes a blank file, echo "text" > file writes one, mv moves, rm deletes, cat reads.',
        'brief.md says it was replaced, so it is the one to delete. Then:',
      ],
      debrief:
        'You made a folder and files, wrote and moved one, and deleted the right brief after reading it. Deleting in a terminal is permanent, so read a file or list a folder before you remove it.',
      realWorld: [
        'In a practice folder, make a notes folder with mkdir notes.',
        'Make a blank file with touch notes/todo.md.',
        'Write a line with echo "My notes" > notes/README.md, then read it with cat.',
        'Move a file with mv, and delete only a file you have just read.',
      ],
      powershellRealWorld: [
        'In a practice folder, make a notes folder with mkdir notes.',
        'Make a blank file with New-Item notes\\todo.md.',
        'Write a line with echo "My notes" > notes\\README.md, then read it with cat.',
        'Move a file with mv, and delete only a file you have just read.',
      ],
    },
    l3: {
      title: 'Level 3: Save point',
      report: 'Your portfolio project has no history yet. Save a first version before anyone changes it.',
      goals: ['The portfolio folder, and only that folder, is a git repository', 'A first commit saves every file in portfolio'],
      hints: [
        'Git tracks one project folder. Go into portfolio before you start, and check with pwd.',
        'git init starts a repository in the folder you are in. git add picks the files to save, git commit saves them, and git status shows where you are at each step.',
        'Step in, start the repository, stage everything, then commit with a message:',
      ],
      debrief:
        'git init made a hidden .git folder: that is the repository. git add put the files in the staging area, and git commit saved them as a version you can go back to. Run git init in your home folder and git would try to track everything you own, so check pwd first.',
      realWorld: [
        'Make a practice folder with one file in it, and cd into it.',
        'Tell git who you are, once per computer: git config --global user.name "Your Name" and git config --global user.email "you@example.com".',
        'Run git init, then git add ., then git commit -m "First version".',
        'Run git log to see your first commit.',
      ],
    },
    l4: {
      title: 'Level 4: Not that one',
      report: 'Three files changed, but one is not ready. Commit only the other two.',
      goals: [
        'A new commit has the finished changes to index.html and style.css',
        'The unfinished file stays out of the commit, and its edit is still in your folder',
      ],
      hints: [
        'Look before you save. git status lists the changed files, and git diff shows the changed lines.',
        'git add followed by file names stages only those files. git diff --staged shows what the commit will hold, and git restore --staged takes a file back out.',
        'cart.js has the unfinished line. Stage the other two, then commit:',
      ],
      debrief:
        'git add lets you choose what goes into each commit, so one commit holds one finished idea. git add . and git commit -a take everything, unfinished work included. Check git diff --staged before you commit.',
      realWorld: [
        'In a practice repository, change two files.',
        'Run git status and git diff to see what changed.',
        'Stage one file with git add <file>, then check git diff --staged.',
        'Commit it, and see the other change still waiting in git status.',
      ],
    },
    l5: {
      title: 'Level 5: Side quest',
      report: 'Your AI assistant drafted a pricing page. The team ships from main, so save it without touching main.',
      goals: ['pricing.html is saved in a commit on a new branch', 'main is untouched: still only the “Home page” commit'],
      hints: [
        'A branch is a separate line of work. Make one before you commit. git status shows which branch you are on.',
        'git switch -c and a name makes a branch and moves you onto it. git add and git commit then save the work there.',
        'Make the branch, then stage and commit the page on it:',
      ],
      debrief:
        'Your commit went on a new branch, so main stayed exactly as the team ships it. Commit on main by mistake and everyone pulling main gets your draft. Check the branch in git status before every commit.',
      realWorld: [
        'In a practice repository, run git switch -c my-feature.',
        'Change a file, then git add and git commit it.',
        'Run git switch main and see that main does not have the change.',
        'Run git log --oneline --all to see both branches.',
      ],
    },
    l6: {
      title: 'Level 6: Wrong branch',
      report: 'Your AI assistant committed the signup work to main. Nothing is pushed yet, so move it off main safely.',
      goals: ['Both signup commits are on a new branch', 'main is back at the “Initial page” commit, with no leftover changes'],
      hints: [
        'Look at the history first: git log --oneline shows which commits sit on main. Save the work on a branch before you move main.',
        'git branch and a name makes a branch right where you are, without moving you. git reset --hard moves the current branch back and throws away uncommitted changes, so make the branch first.',
        'Mark the work with a branch, then move main back two commits:',
      ],
      debrief:
        'The new branch kept both commits, so moving main back lost nothing. This is safe only because nothing was pushed: once others have the commits, rewriting main breaks their copies. Make the branch before you reset.',
      realWorld: [
        'In a practice repository, make two commits on main.',
        'Run git branch rescue to keep them on a branch.',
        'Run git reset --hard HEAD~2 to move main back.',
        'Run git log --oneline --all to see the commits safe on rescue.',
      ],
    },
  },
  l6: {
    title: 'Level 6: Wrong branch',
    report: 'Your AI assistant committed the signup work to main. Nothing is pushed yet, so move it off main safely.',
    short: 'Signup work landed on main.',
    goals: ['Both signup commits are on a new branch', 'main is back at the “Initial page” commit'],
    repoSummary: 'main, 3 commits, clean',
    graphLabel: '1 branch, 3 commits, HEAD on main',
  },
} as const
