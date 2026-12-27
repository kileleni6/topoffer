import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const cli=resolve(process.argv[2]);
function run(...args){
  try {
    return execFileSync(process.execPath,['--use-system-ca',cli,'d1','execute','topoffer-staging','--remote',...args],{stdio:['ignore','pipe','pipe'],encoding:'utf8',maxBuffer:8000000});
  } catch {throw Error('Staging operation failed. Check counts before retrying.')}
}
const query=sql=>JSON.parse(run('--json','--command',sql))[0].results;
const columns='id,action,visitor_key,ip_hint,created_at';
const [header,...lines]=readFileSync(process.argv[3],'utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
assert.equal(header,columns);
assert(lines.length>=1273);
const rows=lines.map(line=>{
  const fields=line.split(',').map(v=>v.replace(/^"(.*)"$/, '$1'));
  assert.equal(fields.length,5);
  assert(/^[0-9a-f-]{36}$/i.test(fields[0]) && fields[1] && fields[2] && Number.isFinite(Date.parse(fields[4])));
  if(fields[3]==='\\N')fields[3]=null;
  return fields;
});
assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
const quote=v=>v===null?'NULL':"'"+v.replaceAll("'","''")+"'";
const sql=rows.map(r=>'INSERT INTO abuse_events('+columns+') VALUES ('+r.map(quote).join(',')+');').join('\n');
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE abuse_events(id TEXT PRIMARY KEY,action TEXT,visitor_key TEXT,ip_hint TEXT,created_at TEXT);'+sql);
const select='SELECT '+columns+' FROM abuse_events ORDER BY id';
const expected=JSON.stringify(db.prepare(select).all());
if(process.argv.includes('--import') || process.argv.includes('--append')){
  const current=query(select);
  if(process.argv.includes('--import'))assert.equal(current.length,0);
  const byId=new Map(JSON.parse(expected).map(row=>[row.id,JSON.stringify(row)]));
  assert(current.every(row=>byId.get(row.id)===JSON.stringify(row)),'Staging diverged; reconcile before importing');
  const existing=new Set(current.map(row=>row.id));
  const delta=rows.filter(row=>!existing.has(row[0]));
  console.log('New events',delta.length);
  if(delta.length){
  const path=resolve('.wrangler',randomUUID()+'.sql');
  writeFileSync(path,delta.map(r=>'INSERT INTO abuse_events('+columns+') VALUES ('+r.map(quote).join(',')+');').join('\n'),{flag:'wx',mode:0o600});
  try {run('--file',path,'--yes')} finally {unlinkSync(path)}
  }
}
const actual=query(select);
assert.equal(actual.length,rows.length);
assert(JSON.stringify(actual)===expected,'Private rows differ');
console.log('Matched',rows.length,'unique events, all five fields including nulls');
