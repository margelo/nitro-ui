'use strict';
// JS stand-ins for UIKit HybridObjects; Yoga itself is the real native library.
let nextTimer = 0;
const timers = new Map();
function timeout(callback) {
  const id = ++nextTimer;
  timers.set(id, callback);
  HermesInternal.enqueueJob(() => {
    const fn = timers.get(id);
    timers.delete(id);
    if (fn) fn();
  });
  return id;
}
class View {
  constructor(label) {
    this.yogaNodePtr = yoga.YGNodeNew();
    this.children = [];
    this.frame = {x: 0, y: 0, width: 0, height: 0};
    this.text = '';
    if (label) {
      yoga.YGNodeStyleSetWidth(this.yogaNodePtr, 100);
      yoga.YGNodeStyleSetHeight(this.yogaNodePtr, 20);
    }
  }
  getFrame() { return this.frame; }
  setFrame(frame) { this.frame = frame; }
  setBackgroundColor() {}
  appendChild(child) {
    const old = this.children.indexOf(child);
    if (old !== -1) this.children.splice(old, 1);
    this.children.push(child);
  }
  insertBefore(child, before) {
    const old = this.children.indexOf(child);
    if (old !== -1) this.children.splice(old, 1);
    this.children.splice(this.children.indexOf(before), 0, child);
  }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
  dispose() { yoga.YGNodeFreeRecursive(this.yogaNodePtr); }
}
const noop = () => {};
const host = {
  Performance: {now: () => Date.now()},
  Timers: {setTimeout: timeout, clearTimeout: id => timers.delete(id), setInterval: timeout, clearInterval: id => timers.delete(id)},
  AnimationFrameScheduler: {requestAnimationFrame: timeout, cancelAnimationFrame: id => timers.delete(id)},
  Logger: {info: noop, debug: noop, warn: noop, error: message => {throw Error(message);}},
  Networking: {},
  UIManager: {createView: () => new View(false), createLabel: () => new View(true)},
  Application: {},
};
globalThis.NitroModulesProxy = {createHybridObject: name => {
  if (!host[name]) throw Error('Missing mock native service: ' + name);
  return host[name];
}};
globalThis.createBenchmarkController = function () {
  const view = new View(false);
  view.setFrame({x: 0, y: 0, width: 320, height: 640});
  return {view, removeAllChildren() { view.children = []; }};
};
