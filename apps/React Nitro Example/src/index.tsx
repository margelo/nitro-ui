import "react-nitro-runtime";
import {
  Application,
  renderRoot,
  ViewController,
  Window,
} from "react-nitro-renderer";
import { App } from "./App";

Application.registerRoot((scene) => {
  const viewController = new ViewController();

  viewController.addOnKeyPressedListener('g', ['command'], () => {
    console.log('CMD + G pressed!')
    Application.reloadRuntime()
  })
  viewController.view.setBackgroundColor(0xffffffff);

  renderRoot(<App />, viewController);

  return new Window(scene, viewController);
});
