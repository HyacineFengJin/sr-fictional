import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {syncProject} from '../scripts/sync_site.mjs';

function git(root,...args){
  const r=spawnSync('git',args,{cwd:root,encoding:'utf8',env:{...process.env,GIT_TERMINAL_PROMPT:'0'}});
  if(r.error)throw r.error;
  assert.equal(r.status,0,r.stderr);
  return r.stdout.trim();
}
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'starforge-sync-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const root=path.join(dir,'work'),remote=path.join(dir,'remote.git');
  fs.mkdirSync(root);
  git(dir,'init','--bare','--initial-branch=main',remote);
  git(root,'init','--initial-branch=main');
  git(root,'config','user.name','Sync Test');
  git(root,'config','user.email','sync-test@example.invalid');
  git(root,'remote','add','origin',remote);
  fs.writeFileSync(path.join(root,'app.txt'),'version 1');
  fs.writeFileSync(path.join(root,'.gitignore'),'.env\noutput/\n');
  git(root,'add','-A');
  git(root,'commit','-m','Initial');
  git(root,'push','origin','main');
  return {dir,root,remote,options:{root,allowedRemotes:[remote],validate:()=>{},report:()=>{}}};
}

test('sync builds and publishes one commit while preserving literal messages and ignored files',t=>{
  const {root,remote,options}=fixture(t);
  fs.writeFileSync(path.join(root,'app.txt'),'version 2');
  fs.writeFileSync(path.join(root,'.env'),'local test settings');
  fs.mkdirSync(path.join(root,'output'));
  fs.writeFileSync(path.join(root,'output','draft.json'),'{}');
  let builds=0;
  const message='更新机制链 $(literal) `example`';
  const result=syncProject({...options,message,validate:()=>{builds++;fs.writeFileSync(path.join(root,'built.txt'),'built version 2');}});
  assert.equal(builds,1);
  assert.equal(result.pushed,true);
  assert.equal(result.committed,true);
  assert.equal(git(remote,'rev-parse','main'),result.head);
  assert.equal(git(remote,'show','main:app.txt'),'version 2');
  assert.equal(git(remote,'show','main:built.txt'),'built version 2');
  assert.equal(git(remote,'log','-1','--format=%B'),message);
  assert.doesNotMatch(git(remote,'ls-tree','-r','--name-only','main'),/\.env|draft\.json/);
  assert.equal(git(root,'status','--porcelain'),'');
  assert.equal(syncProject(options).pushed,false);
  assert.equal(git(root,'rev-parse','HEAD'),result.head);
});

test('check-only rebuilds locally without staging, committing or publishing',t=>{
  const {root,remote,options}=fixture(t),before=git(root,'rev-parse','HEAD');
  const result=syncProject({...options,checkOnly:true,validate:()=>fs.writeFileSync(path.join(root,'built.txt'),'local build')});
  assert.equal(result.checkOnly,true);
  assert.equal(git(root,'rev-parse','HEAD'),before);
  assert.equal(git(remote,'rev-parse','main'),before);
  assert.equal(git(root,'diff','--cached','--name-only'),'');
  assert.equal(fs.readFileSync(path.join(root,'built.txt'),'utf8'),'local build');
});

test('a failed validation does not create a commit or change the index or remote',t=>{
  const {root,remote,options}=fixture(t),before=git(root,'rev-parse','HEAD');
  fs.writeFileSync(path.join(root,'app.txt'),'needs fixing');
  assert.throws(()=>syncProject({...options,validate:()=>{throw Error('Meaningful check failed');}}),/Meaningful check failed/);
  assert.equal(git(root,'rev-parse','HEAD'),before);
  assert.equal(git(remote,'rev-parse','main'),before);
  assert.equal(git(root,'diff','--cached','--name-only'),'');
  assert.match(git(root,'diff'),/needs fixing/);
});

test('a newer remote commit is preserved and stops publishing before validation',t=>{
  const {dir,root,remote,options}=fixture(t),before=git(root,'rev-parse','HEAD');
  const collaborator=path.join(dir,'collaborator');
  git(dir,'clone',remote,collaborator);
  git(collaborator,'config','user.name','Collaborator');
  git(collaborator,'config','user.email','collaborator@example.invalid');
  fs.writeFileSync(path.join(collaborator,'other.txt'),'remote change');
  git(collaborator,'add','-A');
  git(collaborator,'commit','-m','Remote update');
  git(collaborator,'push','origin','main');
  const remoteHead=git(remote,'rev-parse','main');
  fs.writeFileSync(path.join(root,'app.txt'),'local change');
  let validated=false;
  assert.throws(()=>syncProject({...options,validate:()=>{validated=true;}}),/尚未包含/);
  assert.equal(validated,false);
  assert.equal(git(root,'rev-parse','HEAD'),before);
  assert.equal(git(remote,'rev-parse','main'),remoteHead);
  assert.equal(git(root,'diff','--cached','--name-only'),'');
});

test('branch and destination guards prevent publishing to the wrong target',t=>{
  const {root,options}=fixture(t);
  git(root,'checkout','-b','draft');
  assert.throws(()=>syncProject(options),/main 分支/);
  git(root,'checkout','main');
  git(root,'remote','set-url','--push','origin','https://example.invalid/wrong-repository.git');
  assert.throws(()=>syncProject(options),/origin 必须/);
});

test('a rejected push preserves the commit and retry publishes without duplicating it',{skip:process.platform==='win32'},t=>{
  const {root,remote,options}=fixture(t);
  const hook=path.join(remote,'hooks','pre-receive');
  fs.writeFileSync(hook,'#!/bin/sh\nexit 1\n',{mode:0o755});
  fs.writeFileSync(path.join(root,'app.txt'),'retry me');
  const before=git(root,'rev-parse','HEAD');
  assert.throws(()=>syncProject(options),/本地提交已保留/);
  const committed=git(root,'rev-parse','HEAD');
  assert.notEqual(committed,before);
  assert.equal(git(remote,'rev-parse','main'),before);
  fs.unlinkSync(hook);
  const retry=syncProject(options);
  assert.equal(retry.pushed,true);
  assert.equal(retry.committed,false);
  assert.equal(git(root,'rev-parse','HEAD'),committed);
  assert.equal(git(remote,'rev-parse','main'),committed);
});
