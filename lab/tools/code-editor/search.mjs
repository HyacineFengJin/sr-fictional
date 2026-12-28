import {getSearchQuery,setSearchQuery,SearchQuery,findNext,findPrevious,closeSearchPanel,openSearchPanel,replaceNext,replaceAll} from '@codemirror/search'

function el(tag,cls){
  const node=document.createElement(tag)
  node.className=cls
  return node
}
function button(title,text,action){
  const control=el('button','srCodeBtn')
  control.type='button'
  control.title=title
  control.setAttribute('aria-label',title)
  control.textContent=text
  control.onmousedown=e=>e.preventDefault()
  control.onclick=action
  return control
}
function field(name,title){
  const input=el('input','srCodeQuery')
  input.name=name
  input.spellcheck=false
  input.autocomplete='off'
  input.placeholder=title
  input.setAttribute('aria-label',title)
  return input
}
export function showSearch(view,replace=false){
  openSearchPanel(view)
  if(replace)view.dom.querySelector('.srCodeSearch .srCodeToggle[aria-expanded="false"]')?.click()
  return true
}
export function searchPanel(view){
  const dom=el('div','srCodeSearch')
  dom.setAttribute('role','search')
  const top=el('div','srCodeSearchRow')
  const find=field('search','查找')
  find.setAttribute('main-field','true')
  const repl=field('replace','替换为')
  const bottom=el('div','srCodeSearchRow srCodeReplace')
  bottom.hidden=true
  const count=el('span','srCodeCount')
  count.setAttribute('aria-live','polite')
  const expand=button('展开或收起替换','›',()=>{
    bottom.hidden=!bottom.hidden
    expand.setAttribute('aria-expanded',String(!bottom.hidden))
    find.focus()
    find.select()
  })
  expand.classList.add('srCodeToggle')
  expand.setAttribute('aria-expanded','false')
  const flags={}
  for(const [name,label,text] of [['caseSensitive','区分大小写','Aa'],['wholeWord','全字匹配','ab'],['regexp','正则表达式','.*']]){
    const control=flags[name]=button(label,text,()=>{
      control.setAttribute('aria-pressed',String(control.getAttribute('aria-pressed')!=='true'))
      commit()
      find.focus()
    })
    control.classList.add('flag-'+name)
  }
  const prev=button('上一处 (Shift+Enter)','↑',()=>findPrevious(view))
  const next=button('下一处 (Enter)','↓',()=>findNext(view))
  const close=button('关闭查找 (Esc)','×',()=>closeSearchPanel(view))
  const replace=button('替换当前匹配','替换',()=>replaceNext(view))
  const all=button('替换全部匹配','全部替换',()=>replaceAll(view))
  top.append(expand,find,...Object.values(flags),count,prev,next,close)
  bottom.append(repl,replace,all)
  dom.append(top,bottom)
  const sync=()=>{
    const q=getSearchQuery(view.state)
    if(find.value!==q.search)find.value=q.search
    if(repl.value!==q.replace)repl.value=q.replace
    for(const name in flags)flags[name].setAttribute('aria-pressed',String(q[name]))
  }
  let hits=[]
  const refresh=(recount=true)=>{
    const q=getSearchQuery(view.state)
    if(recount){
      hits=[]
      if(q.valid)for(const hit of q.getCursor(view.state)){
        hits.push(hit)
        if(hits.length===10001)break
      }
    }
    const {from,to}=view.state.selection.main
    const ordinal=hits.findIndex(h=>h.from===from&&h.to===to)
    count.textContent=!q.search?'':!q.valid?'格式错误':!hits.length?'无结果':
      ((ordinal>=0?(ordinal+1)+' / ':'')+(hits.length>10000?'10000+':hits.length))
    find.setAttribute('aria-invalid',String(!!q.search&&!q.valid))
    for(const b of [prev,next,replace,all])b.disabled=!hits.length
  }
  function commit(){
    const options={search:find.value,replace:repl.value}
    for(const name in flags)options[name]=flags[name].getAttribute('aria-pressed')==='true'
    const q=new SearchQuery(options)
    if(!q.eq(getSearchQuery(view.state)))view.dispatch({effects:setSearchQuery.of(q)})
  }
  for(const input of [find,repl]){
    input.oninput=e=>{if(!e.isComposing)commit()}
    input.oncompositionend=commit
  }
  dom.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return
    const code=e.key.toLowerCase()
    if(code==='escape')closeSearchPanel(view)
    else if(code==='enter'&&(e.target===find||e.target===repl)){
      commit()
      if(e.target===repl)(e.ctrlKey||e.metaKey?replaceAll:replaceNext)(view)
      else (e.shiftKey?findPrevious:findNext)(view)
    }else if((e.ctrlKey||e.metaKey)&&['h','f'].includes(code)){
      if(code==='h'&&bottom.hidden)expand.click()
      find.focus()
      find.select()
    }else return
    e.preventDefault()
    e.stopPropagation()
  }
  sync()
  return {
    dom,top:true,
    mount(){refresh();find.focus();find.select()},
    update(u){
      const changed=!getSearchQuery(u.state).eq(getSearchQuery(u.startState))
      if(changed)sync()
      if(changed||u.docChanged||u.selectionSet)refresh(changed||u.docChanged)
    }
  }
}
