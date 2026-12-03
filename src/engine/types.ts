export type Tone = 'user' | 'host' | 'path' | 'branch' | 'hash' | 'head' | 'ref' | 'dir'
export type Segment = string | [Tone, string]
export type Line = Segment[]
export type ShellId = 'gitbash' | 'powershell' | 'zsh'
