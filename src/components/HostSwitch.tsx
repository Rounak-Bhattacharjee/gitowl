import type { HostId } from '../engine/types'
import { hosts, strings } from '../strings'

type Props = {
  host: HostId
  onSwitch: (to: HostId) => void
}

/** Quiet by design: the host's name as plain text in the terminal's title strip. Tapping it switches to the other host. */
export function HostSwitch({ host, onSwitch }: Props) {
  const to: HostId = host === 'github' ? 'gitlab' : 'github'
  return (
    <button type="button" className="host-whisper" aria-label={strings.terminal.hostSwitch(hosts[host].name, hosts[to].name)} onClick={() => onSwitch(to)}>
      {hosts[host].name}
    </button>
  )
}
