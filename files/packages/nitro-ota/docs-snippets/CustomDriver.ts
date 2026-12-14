import type { OTACheckContext, UpdateDriver, UpdatePlan } from 'nitro-ota'

export class CustomDriver implements UpdateDriver {
  readonly name = 'custom'

  async checkForUpdate(context: OTACheckContext): Promise<UpdatePlan> {
    // Query your backend using context.state.fingerprint, context.platform, and context.channel.
    // Return { kind: 'noop' }, { kind: 'rollback', target: 'embedded' }, or { kind: 'update', ... }.
    return { kind: 'noop' }
  }
}
