export type PropSetter<Target, Props extends object> = (
  target: Target,
  props: Props,
  propName: keyof Props,
  previousProps?: Props,
) => void;

/**
 * Takes an array of prop names, and a setter function.
 * Whenever one of the props in the group changes, the setter function will be called with all props.
 */
export function groupPropSetter<Target, Props extends object>(
  propNames: readonly (keyof Props)[],
  setter: (target: Target, props: Props) => void,
): PropSetter<Target, Props> {
  return (target, props, propName, previousProps) => {
    for (const groupedPropName of propNames) {
      const hasProp = groupedPropName in props;
      const hadProp = previousProps != null && groupedPropName in previousProps;
      if (hasProp || hadProp) {
        if (propName === groupedPropName) {
          setter(target, props);
        }
        return;
      }
    }
  };
}
