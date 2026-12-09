import {
  Application,
  renderRoot,
  ViewController,
  Window,
} from "nitro-ui-renderer";
import { App } from "./App";
import { recordRootMount } from "./mountTracker";

Application.registerRoot((scene) => {
  recordRootMount();
  const viewController = new ViewController();

  viewController.view.setBackgroundColor(0xffffffff);

  const window = new Window(scene, viewController);
  window.showSplashScreen('launch_screen');
  const onReady = () => window.hideSplashScreen();
  renderRoot(<App onReady={onReady} />, viewController);

  return window;
});
