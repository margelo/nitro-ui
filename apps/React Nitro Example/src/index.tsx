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

  const window = new Window(scene, viewController);
  window.showSplashScreen('launch_screen');
  const onReady = () => window.hideSplashScreen();
  renderRoot(<App onReady={onReady} />, viewController);

  return window;
});
