// porq-hop-tool.mjs — sandbox-safe tool for the Venice agent (jsDelivr only).
// Usage inside sandbox:
//   const { Hop } = await import('https://cdn.jsdelivr.net/gh/Virus0Lav/porq-temp-code-board@main/porq-hop-tool.mjs');
//   const latest = await Hop.latest();
//   const out = await Hop.out();
//   console.log(latest.jobId, Object.keys(out.results), out.results.exec_id_?.stdout);
//   console.log(Hop.authorQueue([{id:'job-007',cmds:[['chain'],['state'],['exec','id']]}]));
const BASE = 'https://cdn.jsdelivr.net/gh/Virus0Lav/porq-temp-code-board@main/';
async function getJson(name) {
  const r = await fetch(BASE + name, { cache: 'no-store' });
  if (!r.ok) throw new Error(name + ' HTTP ' + r.status);
  return r.json();
}
export const Hop = {
  base: BASE,
  latest: () => getJson('latest.json'),
  queue: () => getJson('queue.json'),
  async out(file) {
    const name = file || (await Hop.latest()).outFile;
    return getJson(name);
  },
  async poll(jobId, tries = 20, waitMs = 30000) {
    for (let i = 0; i < tries; i++) {
      const l = await Hop.latest();
      if (l.jobId === jobId) return { latest: l, out: await Hop.out(l.outFile) };
      await new Promise(r => setTimeout(r, waitMs));
    }
    throw new Error('poll timeout for ' + jobId + ' (stale @main cache or job not run yet)');
  },
  authorQueue(jobs) {
    const q = { jobs };
    return ['COMMIT_REQUEST', 'authoredBy: Venice sandbox agent',
      'filename: queue.json', 'code: |', '  ' + JSON.stringify(q),
      'END_COMMIT_REQUEST'].join('\n');
  },
  authorFile(filename, code, sha256) {
    const lines = ['COMMIT_REQUEST', 'authoredBy: Venice sandbox agent',
      'filename: ' + filename];
    if (sha256) lines.push('sha256: ' + sha256);
    lines.push('code: |');
    for (const l of String(code).split('\n')) lines.push('  ' + l);
    lines.push('END_COMMIT_REQUEST');
    return lines.join('\n');
  },
};
export default Hop;
