import "react-nitro-runtime";
import {
  Application,
  renderRoot,
} from "react-nitro-renderer";
import { App } from "./App";

Application.registerRoot((scene) => {
  const viewController = Application.createViewController();

  viewController.addOnKeyPressedListener('g', ['command'], () => {
    console.log('CMD + G pressed!')
    Application.reloadRuntime()
  })
  viewController.view.setBackgroundColor(0xffffffff);

  renderRoot(<App />, viewController);

  return Application.createWindow(scene, viewController);
});
