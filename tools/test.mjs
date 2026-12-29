// Every rope check that needs no browser, side by side. node tools/test.mjs
import { spawn } from 'node:child_process';
const jobs = [
  ['topology.test.mjs'],
  ['truth.mjs'],
  ['names.test.mjs'],
  ...['overhand', 'eight', 'clove', 'bowline', 'slip'].map((k) => ['gate.mjs', k]),
];
const one = (a) =>
  new Promise((done) => {
    const p = spawn(process.execPath, ['tools/' + a[0], ...a.slice(1)]);
    let said = '';
    p.stdout.on('data', (d) => (said += d));
    p.stderr.on('data', (d) => (said += d));
    p.on('close', (code) => {
      console.log(`${code ? 'FAIL' : 'ok  '} ${a.join(' ')}`);
      if (code) console.log(said);
      done(code);
    });
  });
const bad = (await Promise.all(jobs.map(one))).filter(Boolean).length;
console.log(bad ? `${bad} of ${jobs.length} failed` : `all ${jobs.length} passed`);
process.exitCode = bad ? 1 : 0;
