'use strict';
globalThis.benchmark = function (scenario, count) {
  globalThis.benchmarkResult = undefined;
  globalThis.benchmarkError = undefined;
  function finish(value) { globalThis.benchmarkResult = value; }
  function fail(error) { globalThis.benchmarkError = String(error); }
  if (scenario === 'empty') {
    finish(0);
  } else if (scenario === 'promise-chain') {
    let promise = Promise.resolve(0);
    for (let i = 0; i < count; ++i) promise = promise.then(value => value + 1);
    promise.then(finish, fail);
  } else if (scenario === 'async-await') {
    (async function () {
      let sum = 0;
      for (let i = 0; i < count; ++i) sum += await Promise.resolve(1);
      return sum;
    })().then(finish, fail);
  } else if (scenario === 'async-iterator') {
    (async function () {
      let sum = 0;
      const iterator = {
        i: 0,
        [Symbol.asyncIterator]() { return this; },
        next() { return Promise.resolve({done: this.i++ >= count, value: 1}); }
      };
      for await (const value of iterator) sum += value;
      return sum;
    })().then(finish, fail);
  } else if (scenario === 'iterator-helpers') {
    const input = Array.from({length: count}, (_, i) => i);
    finish(input.values().map(x => x + 1).filter(x => x % 2 === 0).reduce((a, b) => a + b, 0));
  } else {
    throw Error('Unknown scenario: ' + scenario);
  }
};
