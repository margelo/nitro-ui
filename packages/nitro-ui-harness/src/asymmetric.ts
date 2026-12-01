/** A value inside an expected value that matches by a rule instead of by equality, like `expect.any(Number)`. */
export class AsymmetricMatcher {
  constructor(
    private readonly description: string,
    private readonly matches: (received: unknown) => boolean,
  ) {}

  asymmetricMatch(received: unknown): boolean {
    return this.matches(received)
  }

  toString(): string {
    return this.description
  }
}
