import {element, icon} from '../utils/dom.js';

// Public GitHub repository. Opening an issue is an explicit user action;
// never embed a token or send the report to an external service silently.
export const FEEDBACK_REPOSITORY = 'https://github.com/baotong6/shanhe-history';
export const ISSUE_URL_LIMIT = 7000;
export const FEEDBACK_TYPES = {
  event:'历史事件 · 时间与史实',
  person:'人物档案 · 经历与身份',
  place:'历史地点 · 古今地名与坐标',
  missing:'数据遗漏',
  territory:'疆域与政权归属',
  battle:'战争与局部战场',
  literary:'文学剧情与章回',
  bug:'网站功能 · 显示与交互',
  suggestion:'功能建议与其他反馈',
};

const siteRoot = new URL('../../', import.meta.url);
const clean = value => String(value ?? '').trim();
const publicID = value => /^[a-z0-9][a-z0-9._-]{0,159}$/i.test(clean(value)) ? clean(value) : '';
const contextLabels = {event:'事件',person:'人物',place:'地点',war:'战争',campaign:'战役',battle:'战场',chapter:'章回',general:'页面'};
const defaultTypes = {event:'event',person:'person',place:'place',war:'battle',campaign:'battle',battle:'battle',chapter:'literary',general:'suggestion'};

// Use explicit public record IDs, not the current URL, which could contain
// unrelated filters, a hash, or identifiers of locally imported private data.
export function feedbackContext({kind='general',id,name,world,stageId,stageName,chapter,warId,page='index.html',type}={},root=siteRoot) {
  kind=Object.hasOwn(contextLabels,kind)?kind:'general';
  id=publicID(id);
  stageId=publicID(stageId);
  warId=publicID(warId);
  world=publicID(world);
  const url = new URL(kind==='person'?'person.html':
    ['war','campaign'].includes(kind)?'wars.html':
    kind==='general'&&['index.html','person.html','wars.html','sgz.html'].includes(page)?page:'index.html',root);
  if(world && !['war','campaign'].includes(kind))url.searchParams.set('world',world);
  if(id){
    if(kind==='person')url.searchParams.set('id',id);
    else if(kind==='campaign'){if(warId)url.searchParams.set('war',warId);url.searchParams.set('campaign',id);}
    else if(['event','place','war','battle','chapter'].includes(kind))url.searchParams.set(kind,id);
  }
  if(kind==='battle' && stageId)url.searchParams.set('event',stageId);
  return {kind,id,name:clean(name)||'网站整体',world,stageId,stageName:clean(stageName),
    chapter:clean(chapter),warId, type:Object.hasOwn(FEEDBACK_TYPES,type)?type:defaultTypes[kind],url:url.href};
}

export function formatFeedback(context,{type,title,description,reference}) {
  const subject=clean(title).replace(/\s+/g,' ');
  const category=FEEDBACK_TYPES[type]??FEEDBACK_TYPES.suggestion;
  const details=[
    '- 反馈类型：'+category,
    '- 关联'+contextLabels[context.kind]+'：'+context.name,
    context.id&&'- 条目 ID：'+context.id,
    context.world&&'- 历史时期 / 作品：'+context.world,
    context.warId&&'- 所属战争 ID：'+context.warId,
    context.stageId&&'- 当前阶段事件 ID：'+context.stageId,
    context.stageName&&'- 当前战场阶段：'+context.stageName,
    context.chapter&&'- 章回：'+context.chapter,
    '- 页面链接：'+context.url,
  ].filter(Boolean).join('\n');
  return {
    title:'['+category.split(' · ')[0]+'] '+subject,
    body:details+'\n\n### 问题描述与修改建议\n'+clean(description)+'\n\n### 参考史料 / 依据\n'+(clean(reference)||'未填写'),
  };
}

export function issueDraft(report,repository=FEEDBACK_REPOSITORY) {
  const url=new URL(repository.replace(/\/$/,'')+'/issues/new');
  url.searchParams.set('title',report.title);
  url.searchParams.set('body',report.body);
  if(url.href.length<=ISSUE_URL_LIMIT)return {url:url.href,includesBody:true};
  url.searchParams.delete('body');
  return {url:url.href,includesBody:false};
}

let ui, context, activeKey, lastTrigger;
const draftCache=new Map();
const keyFor=c=>[c.kind,c.id,c.stageId,c.warId,c.url].join('|');

function makeButton(text,className='feedback-entry') {
  const button=element('button',className,text);
  button.type='button';
  return button;
}

export function feedbackButton(data,label='纠错') {
  const button=makeButton('');
  button.append(icon('feedback'),element('span','',label));
  button.title='反馈此条目';
  button.setAttribute('aria-haspopup','dialog');
  button.onclick=()=>openFeedback(data,button);
  return button;
}

function generalContext() {
  const url=new URL(location.href);
  const page=url.pathname.split('/').pop()||'index.html';
  const names={'index.html':'历史地图','person.html':'人物档案','wars.html':'战争档案','sgz.html':'《三国志》文献目录'};
  const world=url.searchParams.get('world');
  const chapter=publicID(url.searchParams.get('chapter'));
  if(page==='index.html'&&chapter&&publicID(world))return {kind:'chapter',id:chapter,name:chapter,world};
  return {page,name:names[page]??'网站整体',world};
}

function createForm() {
  const dialog=element('dialog','feedback-dialog');
  dialog.id='feedback-dialog';
  dialog.setAttribute('aria-labelledby','feedback-heading');
  const top=element('div','feedback-heading');
  const heading=element('h2','','反馈与贡献');
  heading.id='feedback-heading';
  const close=makeButton('关闭','feedback-close');
  close.setAttribute('aria-label','关闭反馈');
  close.onclick=()=>dialog.close();
  top.append(heading,close);
  const target=element('div','feedback-target');
  const targetName=element('strong');
  const targetMeta=element('p');
  target.append(targetName,targetMeta);
  const form=element('form','feedback-form');
  function field(name,node,required=false){
    const wrapper=element('label','feedback-field');
    wrapper.append(element('span','',name),node);
    node.required=required;
    form.append(wrapper);
  }
  const type=element('select');
  for(const [value,label] of Object.entries(FEEDBACK_TYPES))type.append(new Option(label,value));
  field('反馈类型',type,true);
  const title=element('input');
  title.type='text';title.maxLength=100;title.placeholder='用一句话概括问题';
  field('标题',title,true);
  const description=element('textarea');
  description.rows=5;description.maxLength=6000;description.placeholder='哪里有问题？建议如何修正？';
  field('问题描述与修改建议',description,true);
  const reference=element('textarea');
  reference.rows=2;reference.maxLength=2500;reference.placeholder='书名、卷次、原文、研究文献或链接（选填）';
  field('参考史料 / 依据（选填）',reference);
  const privacy=element('p','feedback-note','GitHub Issues 可能公开显示。请勿填写个人信息、私有研究数据或账号凭据；打开 GitHub 后须登录并确认提交。');
  const actions=element('div','feedback-actions');
  const submit=makeButton('前往 GitHub 提交','feedback-primary');
  submit.type='submit';
  const copy=makeButton('复制反馈','feedback-secondary');
  const download=makeButton('保存反馈','feedback-secondary');
  actions.append(submit,copy,download);
  const status=element('p','feedback-status');
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  const longNote=element('p','feedback-note','反馈较长，GitHub 链接无法预填全文。请先复制或保存反馈，再打开 Issue 粘贴全文。');
  longNote.hidden=true;
  const fallback=element('textarea','feedback-copy-fallback');
  fallback.readOnly=true;
  fallback.rows=4;
  fallback.hidden=true;
  fallback.setAttribute('aria-label','可手动复制的反馈内容');
  form.append(privacy,longNote,actions,status,fallback);
  dialog.append(top,target,form);
  document.body.append(dialog);

  const values=()=>({type:type.value,title:title.value,description:description.value,reference:reference.value});
  const report=()=>formatFeedback(context,values());
  const reportText=()=>{const r=report();return '# '+r.title+'\n\n'+r.body+'\n';};
  function valid(){
    title.setCustomValidity(title.value.trim()?'':'请填写标题');
    description.setCustomValidity(description.value.trim()?'':'请填写问题描述');
    return form.reportValidity();
  }
  function update(){
    title.setCustomValidity('');
    description.setCustomValidity('');
    const long=!issueDraft(report()).includesBody;
    longNote.hidden=!long;
    submit.textContent=long?'打开 Issue（需粘贴）':'前往 GitHub 提交';
    fallback.hidden=true;
    status.textContent='';
  }
  form.addEventListener('input',update);
  form.onsubmit=event=>{
    event.preventDefault();
    if(!valid())return;
    const draft=issueDraft(report());
    const link=element('a');
    link.href=draft.url;
    link.target='_blank';
    link.rel='noopener noreferrer';
    document.body.append(link);
    link.click();
    link.remove();
    status.textContent=draft.includesBody?'请在 GitHub 页面检查内容并确认提交。':'请把复制或保存的全文粘贴到 GitHub Issue 后再提交。';
  };
  copy.onclick=async()=>{
    if(!valid())return;
    const text=reportText();
    try{
      await navigator.clipboard.writeText(text);
      status.textContent='已复制反馈内容。';
    }catch{
      fallback.hidden=false;fallback.value=text;fallback.focus();fallback.select();
      status.textContent='浏览器未允许自动复制，请手动复制下方已选中的文本。';
    }
  };
  download.onclick=()=>{
    if(!valid())return;
    const url=URL.createObjectURL(new Blob([reportText()],{type:'text/markdown;charset=utf-8'}));
    const a=element('a');a.href=url;a.download='chronoatlas-feedback.md';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='已发起下载；可将 Markdown 文件交给维护者。';
  };
  dialog.addEventListener('close',()=>{
    draftCache.set(activeKey,values());
    if(draftCache.size>20)draftCache.delete(draftCache.keys().next().value);
    if(lastTrigger?.isConnected)lastTrigger.focus();
  });
  return {dialog,targetName,targetMeta,type,title,description,reference,update};
}

export function openFeedback(data={},trigger=document.activeElement) {
  if(!ui)ui=createForm();
  if(ui.dialog.open)return;
  context=feedbackContext(data);
  activeKey=keyFor(context);
  lastTrigger=trigger;
  ui.targetName.textContent=contextLabels[context.kind]+'：'+context.name;
  ui.targetMeta.textContent=[context.id,context.stageName,context.chapter].filter(Boolean).join(' · ');
  ui.targetMeta.hidden=!ui.targetMeta.textContent;
  const saved=draftCache.get(activeKey);
  ui.type.value=saved?.type??context.type;
  ui.title.value=saved?.title??'';
  ui.description.value=saved?.description??'';
  ui.reference.value=saved?.reference??'';
  ui.update();
  ui.dialog.showModal();
  ui.title.focus();
}

if(typeof document!=='undefined')document.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-feedback-general]');
  if(button)openFeedback(generalContext(),button);
});
