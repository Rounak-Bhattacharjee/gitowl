export type Tone = 'user' | 'host' | 'path' | 'branch' | 'hash' | 'head' | 'ref' | 'dir' | 'staged' | 'unstaged' | 'tip' | 'nudge'
export type Segment = string | [Tone, string]
export type Line = Segment[]
export type ShellId = 'gitbash' | 'powershell' | 'zsh'
/** Where the team repository lives for the levels that depend on it. */
export type HostId = 'github' | 'gitlab'
