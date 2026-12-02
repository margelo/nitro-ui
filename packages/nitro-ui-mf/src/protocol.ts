/** What a nitro-ui-mf remote container reports about its build, so a host can check that it can run it. */
export interface ContainerInfo {
  readonly protocol: number
  readonly development: boolean
}

/** Changes whenever the contract between nitro-ui-mf hosts and remote containers changes. */
export const containerProtocol = 1
