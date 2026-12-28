// PORQ driver for Venice sandbox agent. Load via jsDelivr SHA-pinned URL.
// Read: jsDelivr mirror. Execute: sandbox-native. Write/live hop: chat export to Juno.
(function (global) {
  'use strict';
  var REPO = 'Virus0Lav/porq-temp-code-board';
  function cleanSha(sha) {
    if (!sha) return 'main';
    sha = String(sha).trim();
    return /^[0-9a-fA-F]{7,40}$/.test(sha) ? sha : 'main';
  }
  function mirrorUrl(sha, file) {
    file = String(file || '').replace(/^\/+/, '');
    return 'https://cdn.jsdelivr.net/gh/' + REPO + '@' + cleanSha(sha) + '/' + file;
  }
  async function readText(sha, file) {
    var r = await fetch(mirrorUrl(sha, file), {mode:'cors', credentials:'omit', cache:'no-store'});
    if (!r.ok) throw new Error('readText ' + r.status + ' ' + file);
    return await r.text();
  }
  async function readJson(sha, file) {
    var t = await readText(sha, file);
    return JSON.parse(t);
  }
  async function loadBoard(sha) {
    var table = await readJson(sha, 'deploy-table.json');
    var verdict = await readJson(sha, 'channel-verdict.json');
    return {
      sha: cleanSha(sha),
      table: table,
      verdict: verdict,
      pinned: table.pinned,
      stable: table.stable,
      counts: table.counts,
      stableCount: (table.stable || []).length
    };
  }
  function relayRequest(op) {
    op = op || {};
    var lines = [
      'PORQ_RELAY_REQUEST',
      'operation: ' + (op.operation || 'create'),
      'filename: ' + (op.filename || 'index.html'),
      'type: ' + (op.type || 'html'),
      'ttlSeconds: ' + (op.ttlSeconds || 18000)
    ];
    if (op.id) lines.push('id: ' + op.id);
    if (op.targetUrl) lines.push('targetUrl: ' + op.targetUrl);
    if (op.successMarker) lines.push('successMarker: ' + op.successMarker);
    lines.push('code: |');
    String(op.code || '').split('\n').forEach(function (l) { lines.push('  ' + l); });
    lines.push('verify: |');
    lines.push('  ' + (op.verify || 'GET generated URL, check status/body, confirm sitemap listed'));
    lines.push('END_PORQ_RELAY_REQUEST');
    return lines.join('\n');
  }
  function hopRequest(op) {
    op = op || {};
    return [
      'POSTVIAGET_HOP_REQUEST',
      'targetUrl: ' + (op.targetUrl || ''),
      'method: ' + (op.method || 'POST'),
      'successMarker: ' + (op.successMarker || ''),
      'engineCode: |',
      String(op.engineCode || '').split('\n').map(function(l){return '  '+l;}).join('\n'),
      'testOutput: |',
      String(op.testOutput || '').split('\n').map(function(l){return '  '+l;}).join('\n'),
      'END_POSTVIAGET_HOP_REQUEST',
      'Rules: no cookie/CSRF/password/access-key values. Juno injects secrets securely outside sandbox.'
    ].join('\n');
  }
  function commitRequest(op) {
    op = op || {};
    var lines = ['COMMIT_REQUEST','authoredBy: '+(op.authoredBy||'Venice sandbox agent'),'filename: '+(op.filename||'file.txt')];
    if (op.sha256) lines.push('sha256: '+op.sha256);
    if (op.contentBase64) lines.push('contentBase64: '+op.contentBase64);
    else { lines.push('code: |'); String(op.code||'').split('\n').forEach(function(l){lines.push('  '+l);}); }
    lines.push('END_COMMIT_REQUEST');
    return lines.join('\n');
  }
  function copyLog(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    if (typeof document === 'undefined') return Promise.resolve();
    var ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
    return Promise.resolve();
  }
  function selfTest() {
    var out = [];
    function eq(name, a, b) { out.push((a === b ? 'PASS' : 'FAIL') + '\t' + name); }
    eq('sha40', mirrorUrl('a'.repeat(40), 'deploy-table.json').includes('@' + 'a'.repeat(40) + '/'), true);
    eq('sha7', cleanSha('abc1234'), 'abc1234');
    eq('sha-upper', cleanSha('ABC1234'), 'ABC1234');
    eq('no-sha-main', cleanSha(''), 'main');
    eq('invalid-main', cleanSha('zzz'), 'main');
    eq('short-main', cleanSha('a1b2'), 'main');
    eq('slash-strip', mirrorUrl('main', '///deploy-table.json').includes('//deploy'), false);
    eq('relay', relayRequest({code:'x'}).includes('PORQ_RELAY_REQUEST'), true);
    eq('hop', hopRequest({targetUrl:'https://example.com'}).includes('POSTVIAGET_HOP_REQUEST'), true);
    return out;
  }
  global.PorqDriver = {REPO:REPO, cleanSha:cleanSha, mirrorUrl:mirrorUrl, readText:readText, readJson:readJson, loadBoard:loadBoard, relayRequest:relayRequest, hopRequest:hopRequest, commitRequest:commitRequest, copyLog:copyLog, selfTest:selfTest};
})(typeof window !== 'undefined' ? window : globalThis);

export const PorqDriver = globalThis.PorqDriver;
export default PorqDriver;
