export type Tone = 'user' | 'host' | 'path' | 'branch' | 'hash' | 'head' | 'ref' | 'dir' | 'staged' | 'unstaged' | 'tip' | 'nudge'
export type Segment = string | [Tone, string]
export type Line = Segment[]
export type ShellId = 'gitbash' | 'powershell' | 'zsh'
