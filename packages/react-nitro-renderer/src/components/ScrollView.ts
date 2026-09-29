import { uiManager } from "../UIManager";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";

export interface ScrollViewProps extends ViewProps {
}

export const ScrollView = registerView(
    "ScrollView",
    () => uiManager.createScrollView(),
    {...viewPropsSetters}
)