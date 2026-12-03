// Static starting view of level 6. The engine replaces this later.
export type Tone = 'user' | 'host' | 'path' | 'branch' | 'hash' | 'head' | 'ref'
export type Segment = string | [Tone, string]

const prompt: Segment[][] = [
  [['user', 'you@PC'], ' ', ['host', 'MINGW64'], ' ', ['path', '~/signup'], ' ', ['branch', '(main)']],
]

export const transcript: Segment[][] = [
  ...prompt,
  ['$ git log --oneline'],
  [['hash', 'b41f2c8'], ' ', ['hash', '('], ['head', 'HEAD -> '], ['ref', 'main'], ['hash', ')'], ' Add signup form'],
  [['hash', '9a07d13'], ' Add signup styles'],
  [['hash', '3e5c9aa'], ' Initial page'],
  [''],
  ...prompt,
  ['$ git stauts'],
  ["git: 'stauts' is not a git command. See 'git --help'."],
  [''],
  ['The most similar command is'],
  ['\tstatus'],
  [''],
  ...prompt,
  ['$ '],
]

export const chips = ['git status', 'git log', 'git branch', 'git switch']

export const commits = ['3e5c9aa', '9a07d13', 'b41f2c8']
