import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);

test('editorial ledgers reproduce from current evidence and review decisions', () => {
  execFileSync('python3', ['scripts/audit-sgz.py', '--check'], {cwd: root});
});

test('one fact number connects independent witnesses across biographies and source layers', () => {
  const ledger = readFileSync(new URL('data/sgz/audit/facts.tsv', root), 'utf8');
  const facts = new Map(ledger.trimEnd().split('\n').slice(1).map(line => {
    const [number, id, , , , refs] = line.split('\t');
    return [id, {number, refs: refs.split(' ')}];
  }));
  const changban = facts.get('battle-changban');
  assert.equal(changban.number, 'F-2E5CEF263150');
  assert.ok(changban.refs.includes('sgz-v32-p0011'));
  assert.ok(changban.refs.includes('sgz-v36-p0016'));
  const fan = facts.get('wu-invades-fan');
  assert.ok(fan.refs.includes('sgz-v04-p0007'));
  assert.ok(fan.refs.includes('sgz-v04-p0007-n01'));
});
