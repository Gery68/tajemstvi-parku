const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = fs.readFileSync(__dirname + '/../service-worker.js', 'utf8');
(async () => {
  const events = {}, cached = new Map(), deleted = [], scope = 'https://park.test/';
  let installed = false, claimed = false, online = true;
  const context = vm.createContext({URL,
    self: {location:{origin:'https://park.test'}, registration:{scope}, addEventListener(k, fn){events[k]=fn;}, skipWaiting(){installed=true;}, clients:{claim(){claimed=true;}}},
    caches: {async open(){return {async addAll(paths){for(const path of paths) cached.set(new URL(path,scope).href, 'cached:'+path);},async match(request){return cached.get(new URL(typeof request==='string'?request:request.url,scope).href);}};},async keys(){return ['park-quest-v22','park-quest-v23','other-app'];},async delete(key){deleted.push(key);}},
    async fetch(request){if(!online)throw Error('offline');return 'network:'+request.url;}
  });
  vm.runInContext(code, context);
  let pending; events.install({waitUntil(p){pending=p;}});await pending;assert(installed);
  assert(cached.has(scope+'app.js?v=23')); assert(cached.has(scope+'styles.css?v=23'));
  events.activate({waitUntil(p){pending=p;}});await pending;assert(claimed);assert.deepEqual(deleted,['park-quest-v22']);
  async function request(path, mode='cors', method='GET'){let response;events.fetch({request:{url:new URL(path,scope).href,mode,method},respondWith(p){response=p;}});return response===undefined?undefined:await response;}
  assert.equal(await request('?test=1','navigate'),'network:https://park.test/?test=1');
  online=false;assert.equal(await request('?test=1','navigate'),'cached:./index.html');
  assert.equal(await request('app.js?v=23'),'cached:./app.js?v=23');
  assert.equal(await request('assets/video-studna-prani.mp4'),undefined);
  assert.equal(await request('https://external.test/library.js'),undefined);
  assert.equal(await request('anything','cors','POST'),undefined);
  console.log('PASS: versioned offline core, online navigation, offline fallback with query, scoped cache cleanup, no interception of media/external/non-GET requests.');
})().catch(error=>{console.error(error);process.exitCode=1;});
