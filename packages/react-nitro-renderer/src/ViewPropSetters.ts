import { applyYogaProps } from "./YogaPropSetters";
import { applyStyleProps } from "./StylePropSetters";

export const viewPropsSetters = {
  layout: applyYogaProps,
  style: applyStyleProps,
};
