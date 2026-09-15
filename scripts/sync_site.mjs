import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot=fileURLToPath(new URL('../',import.meta.url));
const githubRemotes=[
  'https://github.com/HyacineFengJin/sr-fictional.git',
  'https://github.com/HyacineFengJin/sr-fictional',
  'git@github.com:HyacineFengJin/sr-fictional.git',
  'ssh://git@github.com/HyacineFengJin/sr-fictional.git',
];
const defaultMessage=()=>`Update Starforge ${new Date().toISOString()}`;

function command(root,program,args,{live=false,allowFailure=false}={}){
  const r=spawnSync(program,args,{
    cwd:root,encoding:'utf8',stdio:live?'inherit':'pipe',
    env:{...process.env,GIT_TERMINAL_PROMPT:'0'},maxBuffer:16*1024*1024,
  });
  if(r.error)throw r.error;
  if(r.status!==0&&!allowFailure)throw Error(`${program} ${args[0]} failed (exit ${r.status}).${live?'':'\n'+(r.stderr||r.stdout||'').trim()}`);
  return r;
}

function validateProject(root){
  for(const file of ['build_site.mjs','test_all.mjs','check_pages.mjs']){
    command(root,process.execPath,[path.join(projectRoot,'scripts',file)],{live:true});
  }
}

// The exported options let integration tests exercise real Git repositories without publishing.
export function syncProject({
  root=projectRoot,message=defaultMessage(),checkOnly=false,
  allowedRemotes=githubRemotes,validate=()=>validateProject(root),report=console.log,
}={}){
  if(!message.trim()||message.includes('\0'))throw Error('请提供非空的更新说明。');
  const git=(args,options)=>command(root,'git',args,options);
  const output=args=>git(args).stdout.trim();
  const top=output(['rev-parse','--show-toplevel']);
  if(fs.realpathSync(top)!==fs.realpathSync(root))throw Error('请在星构工坊仓库中运行此命令。');
  const branch=output(['branch','--show-current']);
  if(branch!=='main')throw Error('同步只允许在 main 分支运行；请先完成当前分支的工作。');
  const gitDir=output(['rev-parse','--absolute-git-dir']);
  if(['MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply'].some(name=>fs.existsSync(path.join(gitDir,name)))){
    throw Error('Git 合并、变基或挑选提交尚未完成，请先处理再同步。');
  }
  const remotes=[
    ...output(['remote','get-url','--all','origin']).split('\n'),
    ...output(['remote','get-url','--push','--all','origin']).split('\n'),
  ];
  if(remotes.length!==2||remotes.some(url=>!allowedRemotes.includes(url))){
    throw Error('origin 必须指向 HyacineFengJin/sr-fictional，且只能有一个推送地址。');
  }
  if(output(['diff','--name-only','--diff-filter=U']))throw Error('存在未解决的冲突，请先处理再同步。');
  if(checkOnly){
    validate();
    report('本地构建和检查通过；未暂存、提交或推送。');
    return {checkOnly:true,pushed:false,committed:false};
  }

  // Reuse this machine's GitHub CLI login when available; Git handles credentials internally.
  const useGh=remotes[0].startsWith('https://github.com/')&&spawnSync('gh',['--version'],{stdio:'ignore'}).status===0;
  const auth=useGh?['-c','credential.helper=','-c','credential.helper=!gh auth git-credential']:[];
  report('检查 GitHub main 分支…');
  git([...auth,'fetch','--no-tags','origin','main'],{live:true});
  const remoteHead=output(['rev-parse','FETCH_HEAD']);
  const ancestor=git(['merge-base','--is-ancestor',remoteHead,'HEAD'],{allowFailure:true});
  if(ancestor.status===1)throw Error('GitHub main 有本地尚未包含的提交。请先合并或变基；本次没有提交、推送或覆盖远端。');
  if(ancestor.status!==0)throw Error('无法确认本地与远端的提交关系，本次停止同步。');
  git(['var','GIT_AUTHOR_IDENT']);
  git(['var','GIT_COMMITTER_IDENT']);

  report('构建站点、运行测试并检查 Pages Functions…');
  validate();
  git(['add','-A','--','.']);
  const diff=git(['diff','--cached','--quiet'],{allowFailure:true});
  if(diff.status!==0&&diff.status!==1)throw Error('无法检查暂存内容，本次停止同步。');
  const committed=diff.status===1;
  if(committed)git(['commit','-m',message],{live:true});
  const head=output(['rev-parse','HEAD']);
  if(head===remoteHead){
    report('GitHub 已是最新版本，无需重复部署。https://littleica.com/');
    return {head,committed,pushed:false};
  }
  report('上传到 GitHub，触发 Cloudflare Pages 自动部署…');
  try{git([...auth,'push','origin','HEAD:refs/heads/main'],{live:true});}
  catch(error){throw Error(`推送未完成；本地提交已保留。解决连接或远端更新后，可重新运行同一命令。\n${error.message}`);}
  report(`GitHub 已同步 ${head.slice(0,7)}。Cloudflare Pages 将自动构建并更新 https://littleica.com/`);
  report('线上状态：https://dash.cloudflare.com/858c17565b40f1e908d8ad7aa201c65f/pages/view/sr-fictional');
  return {head,committed,pushed:true};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args.includes('--help')){
    console.log('npm run sync -- "更新说明"\n提交所有未被 .gitignore 排除的项目改动并推送 main，触发 Pages 自动部署。\nnpm run sync -- --check\n仅执行本地构建和检查。');
  }else{
    try{
      const checkOnly=args.includes('--check');
      const rest=args.filter(arg=>arg!=='--check');
      if(rest.some(arg=>arg.startsWith('--')))throw Error('未知参数；请用 --help 查看用法。');
      syncProject({checkOnly,message:rest.length?rest.join(' '):defaultMessage()});
    }catch(error){console.error(`同步停止：${error.message}`);process.exitCode=1;}
  }
}
