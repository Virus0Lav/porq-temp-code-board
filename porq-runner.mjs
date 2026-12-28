import './porq-driver.mjs';
// Persistent runner for Venice sandbox agent. Load after porq-driver.js from jsDelivr SHA.
// Short invocations:
//   R = PorqRunner.start('e7a1eff')
//   await R.board()
//   R.commit('file.txt', 'exact content')      -> COMMIT_REQUEST text + copy
//   R.create('index.html', '<html>...')        -> PORQ_RELAY_REQUEST create
//   R.hop({targetUrl, successMarker, engineCode, testOutput})
//   await R.result('<newSha>', 'result-<stamp>.json')
//   R.log() / R.queue() / R.clear()
(function (global) {
  'use strict';
  var KEY = 'porqRunner.v1';
  function store() {
    try { return global.localStorage; } catch (e) { return null; }
  }
  function load() {
    var s = store();
    if (!s) return {sha:'main', queue:[], log:[]};
    try { return JSON.parse(s.getItem(KEY) || '{"sha":"main","queue":[],"log":[]}'); }
    catch (e) { return {sha:'main', queue:[], log:[]}; }
  }
  function save(state) {
    var s = store();
    if (s) s.setItem(KEY, JSON.stringify(state));
    return state;
  }
  function b64(text) {
    return btoa(unescape(encodeURIComponent(text)));
  }
  async function sha256(text) {
    if (!global.crypto || !crypto.subtle) return '';
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,'0');}).join('');
  }
  function start(sha) {
    var state = load();
    if (sha) state.sha = PorqDriver.cleanSha(sha);
    save(state);
    function enqueue(kind, text) {
      state = load();
      state.queue.push({kind:kind, at:new Date().toISOString(), text:text});
      state.log.push(kind + ' queued ' + new Date().toISOString());
      save(state);
      try { if (PorqDriver.copyLog) PorqDriver.copyLog(text); } catch (e) {}
      return text;
    }
    return {
      sha: function(){ return load().sha; },
      setSha: function(next){ state=load(); state.sha=PorqDriver.cleanSha(next); save(state); return state.sha; },
      board: function(){ return PorqDriver.loadBoard(load().sha); },
      read: function(file){ return PorqDriver.readText(load().sha, file); },
      json: function(file){ return PorqDriver.readJson(load().sha, file); },
      result: function(nextSha, file){
        if (nextSha) this.setSha(nextSha);
        return PorqDriver.readJson(load().sha, file);
      },
      commit: async function(filename, content) {
        var digest = await sha256(content);
        return enqueue('commit', PorqDriver.commitRequest({filename:filename, sha256:digest, contentBase64:b64(content)}));
      },
      create: function(filename, code, ttlSeconds) {
        return enqueue('relay-create', PorqDriver.relayRequest({operation:'create', filename:filename, type:(filename.split('.').pop()||'html'), ttlSeconds:ttlSeconds||18000, code:code}));
      },
      relay: function(op){ return enqueue('relay', PorqDriver.relayRequest(op)); },
      hop: function(op){ return enqueue('hop', PorqDriver.hopRequest(op)); },
      queue: function(){ return load().queue; },
      log: function(){ return load().log; },
      clear: function(){ save({sha:load().sha, queue:[], log:[]}); return 'cleared'; },
      selfTest: function(){
        var out=[];
        out.push((this.sha() ? 'PASS' : 'FAIL') + '\tsha persisted');
        out.push((typeof this.commit === 'function' ? 'PASS' : 'FAIL') + '\tcommit short invocation');
        out.push((typeof this.hop === 'function' ? 'PASS' : 'FAIL') + '\thop short invocation');
        out.push((typeof this.result === 'function' ? 'PASS' : 'FAIL') + '\tresult readback');
        return out;
      }
    };
  }
  global.PorqRunner = {start:start};
})(typeof window !== 'undefined' ? window : globalThis);

export const PorqRunner = globalThis.PorqRunner;
export const PorqDriver = globalThis.PorqDriver;
export default PorqRunner;
