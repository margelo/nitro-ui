declare global {
  var hermesFFI: {
    add(left: number, right: number): number;
  };
}

// Installed by the compiled Hermes module before the app bundle runs.
export const add = globalThis.hermesFFI.add;
