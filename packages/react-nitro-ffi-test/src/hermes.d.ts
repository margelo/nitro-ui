// TypeScript-only declarations; Hermes supplies the builtins and native types.
type c_double = number;

declare const $SHBuiltin: {
  extern_c<T extends (...args: any[]) => any>(
    options: { include: string },
    signature: T,
  ): T;
};

declare var hermesFFI: {
  add(left: number, right: number): number;
};
