export type PropSetter<Target, Props extends object> = (
  target: Target,
  props: Props,
  propName: keyof Props,
  previousProps?: Props,
) => void;

export function groupPropSetter<Target, Props extends object>(
  propNames: readonly (keyof Props)[],
  setter: (target: Target, props: Props) => void,
): PropSetter<Target, Props> {
  return (target, props, propName, previousProps) => {
    // The first group key present in either snapshot owns the update.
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
