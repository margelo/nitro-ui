let nextId = 1

/** Mirrors the members every Nitro HybridObject exposes, for classes implemented in JavaScript on the web. */
export abstract class WebHybridObject {
  readonly __type?: string
  readonly #id = nextId++

  toString(): string {
    return `[HybridObject ${this.constructor.name}#${this.#id}]`
  }

  equals(other: WebHybridObject): boolean {
    return other === this
  }

  dispose(): void {}
}
