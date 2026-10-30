const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const source = fs.readFileSync(__dirname + '/../app.js', 'utf8');
function boot({saved, test = true, storage = new Map(), brokenStorage = false} = {}) {
  const nodes = new Map(), documentEvents = {}, windowEvents = {}, timers = [], intervals = [];
  const storageKey = test ? 'parkQuestRouteTestProgress-v1' : 'parkQuestRouteProgress-v1';
  if (saved !== undefined) storage.set(storageKey, String(saved));
  function node(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, {
        textContent: '', innerHTML: '', style: {}, open: false, disabled: false, attributes: {},
        classList: {add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle(c, on) { if (on ?? !classes.has(c)) classes.add(c); else classes.delete(c); }},
        events: {}, addEventListener(name, fn) {this.events[name] = fn;},
        setAttribute(k, v) {this.attributes[k] = v;}, removeAttribute(k) {delete this.attributes[k];},
        showModal() {assert.equal(this.open, false, 'dialog must not open twice'); this.open = true;},
        close() {this.open = false;}, pause() {}, querySelector() {return node('submit');}, play() {return Promise.resolve();}
      });
    }
    return nodes.get(id);
  }
  let watched, watchError, watches = 0, cleared = [];
  const ctx = vm.createContext({
    document: {hidden: false, getElementById: node, addEventListener(name, fn) {documentEvents[name] = fn;}},
    window: {isSecureContext: true, addEventListener(name, fn) {windowEvents[name] = fn;}},
    location: {search: test ? '?test=1' : '', hostname: 'example.test', protocol: 'https:'},
    localStorage: {getItem(k) {if (brokenStorage) throw Error('denied'); return storage.get(k) ?? null;}, setItem(k, v) {if (brokenStorage) throw Error('quota'); storage.set(k, v);}},
    navigator: {onLine: true, geolocation: {watchPosition(ok, err) {watched = ok; watchError = err; return ++watches;}, clearWatch(id) {cleared.push(id);}}},
    URLSearchParams, Date, console: {info() {}}, setTimeout: fn => timers.push(fn), setInterval: fn => intervals.push(fn), confirm: () => true,
    FormData: class {get() {return ctx.answer || '';}}
  });
  vm.runInContext(source, ctx);
  return {node, ctx, storage, documentEvents, windowEvents, timers, intervals, run: code => vm.runInContext(code, ctx), emitPosition: p => watched(p), emitError: e => watchError(e), get watches() {return watches;}, cleared};
}
function arrive(t, accuracy = 5, age = 0) {
  t.run(`handlePosition({coords: {latitude: checkpoints[current].lat, longitude: checkpoints[current].lon, accuracy: ${accuracy}}, timestamp: Date.now() - ${age}})`);
}
function submit(t, answer = '') {t.ctx.answer = answer; t.node('taskForm').events.submit({preventDefault() {}});}
const route = boot();
for (const [i, name] of ['Start', 'Bod 2', 'Bod 3', 'Studna přání', 'Návrat na start'].entries()) {
  assert.equal(route.node('stationTitle').textContent, name);
  arrive(route); assert.equal(route.node('taskDialog').open, true);
  route.run('openTask()'); // second click or repeated GPS must be harmless
  if (i === 3) {submit(route, 'Dvě'); assert.equal(route.run('current'), 3); assert.match(route.node('answerMessage').textContent, /ještě není/);}
  else assert.equal(route.node('answerArea').innerHTML, '');
  submit(route, i === 3 ? 'Tři' : '');
  assert.equal(route.run('current'), i + 1);
  assert.equal(boot({storage: route.storage}).run('current'), i + 1);
}
route.timers.forEach(fn => fn());
assert.equal(route.node('successDialog').open, true);
assert.equal(route.node('stationTitle').textContent, 'Okruh dokončen');
assert.equal(route.node('progressText').textContent, '5 z 5 míst');
route.run('resetGame(false)'); assert.equal(route.run('current'), 0);
assert.equal(route.node('successDialog').open, false);
for (const saved of ['-1', '2.4', 'NaN', 'Infinity', '6', 'oops']) assert.equal(boot({saved}).run('current'), 0, saved);
const blocked = boot({brokenStorage: true}); arrive(blocked); submit(blocked); assert.equal(blocked.run('current'), 1); assert.match(blocked.node('storageMessage').textContent, /neukládá/);
const separateStorage = new Map([['parkQuestRouteProgress-v1', '3']]);
const demo = boot({storage: separateStorage}); assert.equal(demo.run('current'), 0); arrive(demo); submit(demo);
assert.equal(boot({storage: separateStorage, test: false}).run('current'), 3);
assert.equal(boot({storage: separateStorage}).run('current'), 1);
for (const [accuracy, age] of [[91, 0], [5, 60000]]) {const t = boot(); arrive(t, accuracy, age); assert.equal(t.node('taskDialog').open, false); assert.equal(t.run('canOpenTask'), false);}
const invalid = boot(); invalid.run('handlePosition({coords:{latitude: NaN,longitude:14,accuracy:5},timestamp:Date.now()})'); assert.equal(invalid.run('canOpenTask'), false);
const cancel = boot(); arrive(cancel); cancel.node('closeTaskButton').events.click(); assert.equal(cancel.node('taskDialog').open, false);
arrive(cancel); assert.equal(cancel.node('taskDialog').open, false); cancel.node('openTaskButton').events.click(); assert.equal(cancel.node('taskDialog').open, true);
cancel.node('closeTaskButton').events.click(); cancel.run('lastPosition.timestamp=Date.now()-60000'); cancel.node('openTaskButton').events.click(); assert.equal(cancel.node('taskDialog').open, false);
const noSignal = boot(); arrive(noSignal); noSignal.run('lastPosition.timestamp=Date.now()-60000'); noSignal.intervals.forEach(fn => fn()); assert.equal(noSignal.run('canOpenTask'), false); assert.equal(noSignal.node('distanceValue').textContent, '—');
const denied = boot(); denied.run('beginLocation()'); denied.emitError({code: 1}); assert.match(denied.node('locationMessage').textContent, /nebyla povolena/); assert.equal(denied.run('watchId'), null); assert.equal(denied.node('navigationBox').classList.contains('hidden'), true);
denied.run('beginLocation()'); assert.equal(denied.watches, 2);
const returnToGame = boot(); returnToGame.run('beginLocation()'); returnToGame.ctx.document.hidden = true; returnToGame.documentEvents.visibilitychange();
returnToGame.emitPosition({coords: {latitude: 49.0586544, longitude: 14.4302739, accuracy: 5}, timestamp: Date.now()}); assert.equal(returnToGame.node('taskDialog').open, false);
returnToGame.ctx.document.hidden = false; returnToGame.documentEvents.visibilitychange(); assert.equal(returnToGame.watches, 2);
returnToGame.emitPosition({coords: {latitude: 49.0586544, longitude: 14.4302739, accuracy: 5}, timestamp: Date.now()}); assert.equal(returnToGame.node('taskDialog').open, true);
const nav = boot(); nav.run('testTarget=checkpoints[0]'); arrive(nav); assert.equal(nav.node('taskDialog').open, false);
const mute = boot(); mute.node('soundButton').events.click(); assert.equal(mute.node('taskVideo').muted, true); assert.equal(boot({storage: mute.storage}).run('soundOn'), false);
const offline = boot(); offline.ctx.navigator.onLine = false; offline.windowEvents.offline(); assert.match(offline.node('connectionMessage').textContent, /bez internetu/);
const video = boot(); video.run('window.parkQuestTestVideo()'); assert.equal(video.run('current'), 3); video.node('taskVideo').events.error(); assert.match(video.node('videoHint').textContent, /podle textu/); submit(video, 'Tři'); assert.equal(video.run('current'), 4);
assert.equal(boot({test:false}).run('window.parkQuestTestVideo();current'), 0);
console.log('PASS: complete route and answers, reload, corrupt/unavailable storage, isolated test progress, inaccurate/stale/missing GPS, dismissal/reopen, denied permission/retry, background/resume, compass detour, persisted mute, offline message, failed-video fallback.');
