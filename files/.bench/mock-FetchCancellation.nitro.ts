// Stand-in for the native FetchCancellation hybrid object.
export class FetchCancellation {
  cancelled = false
  cancel(): void { this.cancelled = true }
}
