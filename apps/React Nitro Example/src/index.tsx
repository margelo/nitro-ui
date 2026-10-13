import "react-nitro-runtime";
import {
  Application,
  renderRoot,
} from "react-nitro-renderer";
import { App } from "./App";

const application = new Application();

application.registerRoot((scene) => {
  const viewController = application.createViewController();

  viewController.addOnKeyPressedListener('g', ['command'], () => {
    console.log('CMD + G pressed!')
    application.reloadRuntime()
  })
  viewController.view.setBackgroundColor(0xffffffff);

  renderRoot(<App />, viewController);

  return application.createWindow(scene, viewController);
});
