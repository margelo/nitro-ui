'use strict';
// This entire app stays bytecode in both variants, including its React component.
const React = globalThis.__nitroFramework.modules.react;
const Renderer = globalThis.__nitroFramework.modules['react-nitro-renderer'];
globalThis.benchmark = function (_scenario, count) {
  globalThis.benchmarkResult = undefined;
  let update;
  function App() {
    const state = React.useState(0);
    update = state[1];
    const children = [];
    for (let i = 0; i < 50; ++i) {
      children.push(React.createElement(Renderer.Text, {key: i}, 'Yoga ' + state[0] + ':' + i));
    }
    return React.createElement(Renderer.View, {layout: {flex: 1}}, children);
  }
  const controller = createBenchmarkController();
  Renderer.renderRoot(React.createElement(App), controller);
  (async function () {
    // The mock host delivers scheduler callbacks on the Hermes job queue.
    await new Promise(resolve => setTimeout(resolve, 0));
    if (!update) throw Error('Initial render did not mount');
    for (let i = 1; i <= count; ++i) {
      update(i);
      await new Promise(resolve => setTimeout(resolve, 0));
      const labels = controller.view.children[0].children;
      if (labels.length !== 50 || labels[49].text !== 'Yoga ' + i + ':49') {
        throw Error('Text update failed at ' + i);
      }
      if (labels[0].frame.height !== 20) throw Error('Yoga did not apply frames');
    }
    globalThis.benchmarkResult = count * 50;
  })().catch(error => { globalThis.benchmarkError = String(error); });
};
