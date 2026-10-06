import React from '../../packages/react-nitro-renderer/node_modules/react/index.js';
import createReconciler from '../../packages/react-nitro-renderer/node_modules/react-reconciler/index.js';

// Loading the reconciler is part of startup even for this element workload.
globalThis.createBenchmarkReconciler = createReconciler;
globalThis.benchmark = function (_scenario, count) {
  let checksum = 0;
  function Row(props) { return React.createElement('Text', null, props.text); }
  for (let i = 0; i < count; ++i) {
    const element = React.createElement(Row, {text: 'Yoga ' + i});
    const children = React.Children.map([element], child => React.cloneElement(child, {index: i}));
    checksum += children[0].props.index;
  }
  globalThis.benchmarkResult = checksum;
};
