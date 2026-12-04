/** Extracts non-function instance properties, excluding keys shared with the base type. */
export type PropertiesOf<T, Base = object> = {
  [Key in keyof T as Key extends keyof Base
    ? never
    : NonNullable<T[Key]> extends (...args: never[]) => unknown
      ? never
      : Key]: T[Key];
};
