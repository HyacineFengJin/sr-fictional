import {EditorState, StateField, StateEffect, EditorSelection, Prec, Compartment} from '@codemirror/state'
import {EditorView, Decoration, ViewPlugin, lineNumbers, highlightActiveLineGutter, highlightActiveLine, highlightSpecialChars, drawSelection, dropCursor, rectangularSelection, keymap, hoverTooltip, tooltips, showTooltip, activateHover} from '@codemirror/view'
import {defaultKeymap, history, historyKeymap, historyField, indentWithTab, toggleLineComment, undo, redo} from '@codemirror/commands'
import {StreamLanguage, HighlightStyle, syntaxHighlighting, foldGutter, foldService, foldKeymap, foldState, bracketMatching, indentUnit, indentOnInput} from '@codemirror/language'
import {tags} from '@lezer/highlight'
import {autocompletion, closeBrackets, closeBracketsKeymap, acceptCompletion, startCompletion, closeCompletion, completionKeymap, snippet, nextSnippetField, prevSnippetField, clearSnippet} from '@codemirror/autocomplete'
import {search, searchKeymap, highlightSelectionMatches, gotoLine, closeSearchPanel} from '@codemirror/search'
import {setDiagnostics, diagnosticCount, nextDiagnostic, previousDiagnostic} from '@codemirror/lint'
import {showSearch, searchPanel} from './search.mjs'
import {workspace,keywords,ident} from './language.mjs'
export {srBattleCatalog,srBattleHooks,srBattleSystems} from './battle.mjs'

const positions=new Map()
const saveFields={history:historyField,fold:foldState}
const requestSignature=StateEffect.define()
// Only mark existing whitespace. These decorations don't touch selection
// offsets, change the source, or paint over the second line of a soft wrap.
function indentRanges(view){
  const marks=[],doc=view.state.doc,guide=Decoration.mark({class:'srCodeIndent'})
  let previous=-1
  for(const range of view.visibleRanges){
    for(let pos=range.from;pos<=range.to;){
      const line=doc.lineAt(pos)
      pos=line.to+1
      if(line.from<=previous)continue
      previous=line.from
      const indent=/^[\t ]+/.exec(line.text)?.[0]
      if(indent&&indent!==' ')marks.push(guide.range(line.from,line.from+indent.length))
    }
  }
  return Decoration.set(marks)
}
const indentGuides=ViewPlugin.fromClass(class{
  constructor(view){this.decorations=indentRanges(view)}
  update(update){
    if(update.docChanged||update.viewportChanged)this.decorations=indentRanges(update.view)
  }
},{decorations:plugin=>plugin.decorations})
const localization={
  'Fold line':'折叠本行','Unfold line':'展开本行','Folded lines':'折叠代码','Go to line':'跳转到行',
  'go':'跳转','Go':'跳转','close':'关闭','Close':'关闭','No diagnostics':'暂无问题',
  'Find':'查找','Replace':'替换','No matches':'未找到','No matching completions':'没有匹配的补全项',
  'Completions':'代码补全','Jump to line':'跳转到行','No selection':'没有选中内容'
}
const style=HighlightStyle.define([
  {tag:tags.lineComment,class:'srCodeComment'},
  {tag:tags.string,class:'srCodeString'},
  {tag:tags.number,class:'srCodeNumber'},
  {tag:tags.bool,class:'srCodeBool'},
  {tag:tags.keyword,class:'srCodeKeyword'},
  {tag:tags.variableName,class:'srCodeVariable'},
  {tag:tags.special(tags.variableName),class:'srCodeRef'},
  {tag:tags.propertyName,class:'srCodeField'},
  {tag:tags.function(tags.variableName),class:'srCodeFunction'},
  {tag:tags.typeName,class:'srCodeType'},
  {tag:tags.brace,class:'srCodeBrace'},
  {tag:tags.operator,class:'srCodeOperator'}
])
function language(api){
  return StreamLanguage.define({
    name:'SRZ/SRE',
    tokenTable:{srFun:tags.function(tags.variableName),srRef:tags.special(tags.variableName)},
    startState:()=>({depth:0,last:''}),
    token(stream,state){
      if(stream.sol())state.last=''
      if(stream.eatSpace())return null
      if(stream.match('//')){stream.skipToEnd();return 'lineComment'}
      const last=state.last
      if(stream.match(/^"(?:[^"\\]|\\.)*"?/)){state.last='';return 'string'}
      if(stream.match(/^\d+(?:\.\d+)?(?:[eE][+-]?[0-9]+)?%?/)){state.last='';return 'number'}
      if(stream.match(ident)){
        const token=state.last=stream.current()
        if(last==='.'||stream.match(/^\s*:/,false))return 'propertyName'
        if(/^(真|假|true|false)$/.test(token))return 'bool'
        if(/^(unit|group|text|num|numbers|bool|单位|单位组|文本|数值|数列|布尔)$/.test(token))return 'typeName'
        if(/^(role|角色|library|库|path|命途|status|状态|use|引用|extends|继承)$/.test(last))return 'typeName'
        if(keywords.has(token))return 'keyword'
        if(api.refs.has(token))return 'srRef'
        if(stream.match(/^\s*\(/,false)||api.events.has(token))return 'srFun'
        return 'variableName'
      }
      const ch=state.last=stream.next()
      if(ch==='{')state.depth++
      if(ch==='}')state.depth=Math.max(0,state.depth-1)
      return /[{}()[\]]/.test(ch)?'brace':'operator'
    },
    indent(state,text,c){return Math.max(0,state.depth-(/^\s*}/.test(text)?1:0))*c.unit},
    languageData:{commentTokens:{line:'//'},closeBrackets:{brackets:['(','{','"']},indentOnInput:/^\s*}$/}
  })
}
function node(tag,cls,text){
  const el=document.createElement(tag)
  el.className=cls
  if(text!=null)el.textContent=text
  return el
}
function docs(info,jump){
  const dom=node('div','srCodeInfo')
  dom.append(node('div','srCodeInfoTitle',info.signature))
  if(info.detail)dom.append(node('div','srCodeInfoMeta',info.detail))
  if(info.note)dom.append(node('div','srCodeInfoNote',info.note))
  if(info.target&&jump){
    const link=node('button','srCodeGo','转到定义  F12')
    link.type='button'
    link.onclick=()=>jump(info.target)
    dom.append(link)
  }
  return dom
}
function completion(index,source){
  return autocompletion({
    activateOnTypingDelay:85,
    interactionDelay:20,
    maxRenderedOptions:36,
    defaultKeymap:false,
    tooltipClass:()=> 'srCodeComplete',
    override:[ctx=>{
      if(ctx.view?.composing||ctx.state.doc.length>200000)return null
      const r=index.suggest(source(ctx.state),ctx.pos,ctx.explicit)
      if(!r)return null
      return {from:r.from,to:r.to,filter:false,options:r.options.map(x=>{
        const {label,type,detail,insert,meta}=x
        return {label,type,detail,apply:x.isSnippet?snippet(insert):insert,
          info:meta?()=>docs(meta):undefined}
      })}
    }]
  })
}
function signatureHints(index,source){
  const visible=StateField.define({
    create:()=>false,
    update(value,tr){
      for(const action of tr.effects)if(action.is(requestSignature))return action.value
      if(tr.docChanged)return tr.isUserEvent('input')||tr.isUserEvent('delete')
      if(tr.selection&&tr.isUserEvent('select.pointer'))return false
      return value
    }
  })
  return [visible,showTooltip.compute([visible,'selection','doc'],state=>{
    if(!state.field(visible))return null
    const pos=state.selection.main.head
    const h=index.signature(source(state),pos)
    if(!h)return null
    const start=h.args.length>5?Math.max(0,Math.min(h.args.length-3,h.slot-1)):0
    const args=h.args.length>5?h.args.slice(start,start+3):h.args
    return {pos,above:true,create(){
      const dom=node('div','srCodeSignature')
      dom.append(node('strong','',h.name),'(',start?'…  ':'')
      args.forEach((a,i)=>{
        if(i)dom.append(', ')
        dom.append(node('span',start+i===h.slot?'srCurrentParam':'',a))
      })
      dom.append(start+args.length<h.args.length?'  …)':')')
      if(h.hint)dom.append(node('div','srParamHint',h.hint))
      return {dom}
    }}
  }),EditorView.domEventHandlers({
    blur(_,view){if(view.state.field(visible))view.dispatch({effects:requestSignature.of(false)})}
  })]
}
function toDiagnostic(doc,file,value){
  const message=String(value.message??value)
  const match=message.match(/([^\n:]+\.sr[ez]):(\d+):(\d+)\s*[·:]?\s*/i)
  const name=value.file??match?.[1]
  if(name&&name!==file)return null
  const line=Number(value.line??match?.[2]),col=Number(value.col??match?.[3]??1)
  if(!Number.isInteger(line)||line<1||line>doc.lines||!Number.isFinite(col))return null
  const row=doc.line(line)
  const from=Math.min(row.to,row.from+Math.max(0,Math.floor(col)-1))
  const word=row.text.slice(from-row.from).match(ident)?.[0]
  const to=Math.min(row.to,from+(word?.length||1))
  return {from,to,message:match?message.slice(match.index+match[0].length):message,severity:'error'}
}
function remember(view,key){
  if(!key)return
  positions.delete(key)
  positions.set(key,{saved:view.state.toJSON(saveFields),scroll:view.scrollSnapshot()})
  while(positions.size>16)positions.delete(positions.keys().next().value)
}
function foldIcon(open){
  const span=node('span','srFoldArrow'+(open?' open':''),'›')
  span.title=open?'折叠代码块':'展开代码块'
  return span
}
export function mount(ed,config={}){
  const {file='新建.srz',key=file}=config
  const api=srAPI()
  const data=typeof DATA!=='undefined'?DATA:{}
  const index=workspace(file,()=>typeof config.files==='function'?config.files():config.files||{},api,data.roster,data,config.help)
  const parent=ed.parentElement
  const raw=ed.value,initial=ed.selectionStart
  let view,disposed=false,updating=false,oldDoc=null,oldText=''
  function source(state){
    if(state.doc!==oldDoc){oldDoc=state.doc;oldText=state.doc.toString()}
    return oldText
  }
  function locate(target){
    if(target.file===file)jump(target.line,target.col)
    else config.onJump?.(target.file,target.line,target.col)
    return true
  }
  function jump(line,col=1){
    if(disposed)return
    const doc=view.state.doc
    const row=doc.line(Math.max(1,Math.min(doc.lines,Math.floor(line)||1)))
    const offset=row.from+Math.min(row.length,Math.max(0,Math.floor(col)-1||0))
    closeCompletion(view)
    view.dispatch({selection:{anchor:offset},effects:[EditorView.scrollIntoView(offset,{y:'center',x:'nearest'}),requestSignature.of(false)]})
    view.focus()
  }
  function goToSymbol(v){
    const pos=v.state.selection.main.head
    const info=index.at(source(v.state),pos)
    if(info?.target)return locate(info.target)
    if(info)activateHover(v,pos,1)
    return true
  }
  function insert(text,from=view.state.selection.main.from,to=view.state.selection.main.to,back=0,prefix=''){
    if(disposed)return
    const length=view.state.doc.length
    from=Math.max(0,Math.min(length,from))
    to=Math.max(from,Math.min(length,to))
    const addition=String(text).replace(/\r\n?/g,'\n')
    // An optional module import and its call are one undoable edit.
    const changes=[{from,to,insert:addition}]
    if(prefix)changes.unshift({from:0,insert:prefix})
    view.dispatch({changes,selection:{anchor:from+prefix.length+Math.max(0,addition.length-back)},scrollIntoView:true,userEvent:'input.insert'})
    view.focus()
  }
  function sync(v,changed,notify=true){
    const state=v.state,{head,from,to,anchor}=state.selection.main
    const row=state.doc.lineAt(head)
    if(changed)ed.value=source(state)
    ed.setSelectionRange(from,to,head<anchor?'backward':'forward')
    if(changed&&notify)config.onChange?.(ed.value)
    if(notify)config.onCursor?.(row.number,head-row.from+1)
  }
  function diagnostic(errors){
    if(disposed)return
    if(updating){queueMicrotask(()=>diagnostic(errors));return}
    const list=(Array.isArray(errors)?errors:errors?[errors]:[]).map(x=>toDiagnostic(view.state.doc,file,x)).filter(Boolean)
    if(list.length||diagnosticCount(view.state))view.dispatch(setDiagnostics(view.state,list))
  }
  function focus(){if(!disposed)view.focus()}
  function complete(){focus();return startCompletion(view)}
  function hide(v){
    if(closeCompletion(v)||clearSnippet(v)||closeSearchPanel(v))return true
    v.dispatch({effects:requestSignature.of(false)})
    return true
  }
  const wrapMode=new Compartment()
  let wrapped=!!config.wrap
  const extensions=[
    wrapMode.of(wrapped?EditorView.lineWrapping:[]),
    EditorView.editorAttributes.of({class:'srCode'}),
    EditorView.contentAttributes.of({'aria-label':ed.getAttribute('aria-label')||'SRZ / SRE 源码',spellcheck:'false',autocorrect:'off',autocomplete:'off',autocapitalize:'off'}),
    EditorView.darkTheme.of(true),EditorState.phrases.of(localization),EditorState.tabSize.of(2),
    EditorState.allowMultipleSelections.of(true),
    lineNumbers(),highlightActiveLine(),highlightActiveLineGutter(),highlightSpecialChars(),drawSelection(),dropCursor(),rectangularSelection(),
    history(),language(api),syntaxHighlighting(style),indentUnit.of('  '),indentOnInput(),indentGuides,
    closeBrackets(),bracketMatching(),foldService.of((s,a,b)=>index.fold(source(s),a,b)),
    foldGutter({markerDOM:foldIcon}),
    search({top:true,createPanel:searchPanel}),highlightSelectionMatches({minSelectionLength:2}),
    tooltips({parent:document.body}),
    completion(index,source),signatureHints(index,source),
    hoverTooltip((v,pos)=>{
      const info=index.at(source(v.state),pos)
      if(!info)return null
      return {pos:info.from,end:info.to,above:true,create:()=>({dom:docs(info,locate)})}
    },{hoverTime:340,hideOnChange:true}),
    EditorView.domEventHandlers({
      mousedown(e,v){
        if(!(e.ctrlKey||e.metaKey)||e.button!==0||v.composing)return false
        const pos=v.posAtCoords({x:e.clientX,y:e.clientY})
        const target=pos===null?null:index.at(source(v.state),pos)?.target
        if(!target)return false
        e.preventDefault()
        queueMicrotask(()=>{if(!disposed)locate(target)})
        return true
      }
    }),
    Prec.highest(keymap.of([
      {key:'Mod-Space',run:startCompletion},
      {key:'Mod-Shift-Space',run:v=>{v.dispatch({effects:requestSignature.of(true)});return true}},
      {key:'Mod-Enter',run:()=>{config.onCheck?.();return true}},
      {key:'Mod-f',run:v=>showSearch(v)},
      {key:'Mod-h',run:v=>showSearch(v,true)},
      {key:'Mod-g',run:gotoLine},
      {key:'F12',run:goToSymbol},
      {key:'F8',run:nextDiagnostic,shift:previousDiagnostic},
      {key:'Tab',run:v=>acceptCompletion(v)||nextSnippetField(v),shift:prevSnippetField},
      {key:'Escape',run:hide}
    ])),
    keymap.of([...completionKeymap,...closeBracketsKeymap,...defaultKeymap,...searchKeymap,...foldKeymap,...historyKeymap,indentWithTab]),
    EditorView.updateListener.of(u=>{
      if(disposed)return
      if(u.docChanged||u.selectionSet){
        updating=true
        try{sync(u.view,u.docChanged)}finally{updating=false}
        if(u.docChanged&&diagnosticCount(u.state))queueMicrotask(()=>{if(!disposed&&u.state===view.state)diagnostic(null)})
      }
    })
  ]
  let state,scrollTo
  const prev=positions.get(key)
  if(prev?.saved.doc===raw){
    state=EditorState.fromJSON(prev.saved,{extensions},saveFields)
    scrollTo=prev.scroll
  }else state=EditorState.create({doc:raw,selection:{anchor:initial},extensions})
  ed.hidden=true
  parent.classList.add('srCodeHost')
  view=new EditorView({state,parent,scrollTo})
  sync(view,false)
  const receive=()=>{
    if(view.state.doc.toString()===ed.value)return
    const value=ed.value
    const selection=EditorSelection.single(ed.selectionStart,ed.selectionEnd)
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value},selection,scrollIntoView:true,userEvent:'input.replace'})
  }
  ed.addEventListener('input',receive)
  function destroy(){
    if(disposed)return
    disposed=true
    remember(view,key)
    view.destroy()
    parent.classList.remove('srCodeHost')
    ed.removeEventListener('input',receive)
    ed.hidden=false
  }
  return {jump,focus,diagnostic,insert,complete,destroy,
    wrap(value){
      if(disposed||wrapped===!!value)return
      wrapped=!!value
      view.dispatch({effects:wrapMode.reconfigure(wrapped?EditorView.lineWrapping:[])})
    },
    find:replace=>showSearch(view,replace),undo:()=>undo(view),redo:()=>redo(view),
    goToDefinition:()=>goToSymbol(view),toggleComment:()=>toggleLineComment(view),
    get value(){return source(view.state)},get selection(){const {from,to}=view.state.selection.main;return {from,to}},
    get el(){return view.dom}
  }
}
