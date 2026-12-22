import test from 'node:test';
import assert from 'node:assert/strict';
import {feedbackContext,formatFeedback,issueDraft,FEEDBACK_REPOSITORY} from '../src/components/feedback.js';
import {PRECACHE,publicCacheKey} from '../src/pwa-resources.js';

const root='https://example.test/atlas/';
const values={type:'person',title:'人物经历遗漏',description:'请补充令支相关记录',reference:'《三国志》卷八'};

test('feedback contains explicit IDs and subpath-safe public page links',()=>{
  const context=feedbackContext({kind:'person',id:'gongsun-zan',name:'公孙瓒',world:'three-kingdoms'},root);
  assert.equal(context.url,root+'person.html?world=three-kingdoms&id=gongsun-zan');
  const report=formatFeedback(context,values);
  assert.match(report.body,/条目 ID：gongsun-zan/);
  const draft=issueDraft(report);
  const url=new URL(draft.url);
  assert.ok(draft.includesBody);
  assert.equal(url.origin+url.pathname,FEEDBACK_REPOSITORY+'/issues/new');
  assert.equal(url.searchParams.get('body'),report.body);
  assert.equal(url.searchParams.get('title'),report.title);
});
test('battle stage and campaign links retain exact identifiers',()=>{
  const battle=feedbackContext({kind:'battle',id:'huai',world:'shaosong',name:'淮河',stageId:'shaosong-event-123',stageName:'相关事件',chapter:'第六章'},root);
  assert.equal(battle.url,root+'index.html?world=shaosong&battle=huai&event=shaosong-event-123');
  assert.match(formatFeedback(battle,{...values,type:'battle'}).body,/当前阶段事件 ID：shaosong-event-123/);
  const campaign=feedbackContext({kind:'campaign',id:'campaign-id',warId:'war-id',name:'战役'},root);
  assert.equal(campaign.url,root+'wars.html?war=war-id&campaign=campaign-id');
  const chapter=feedbackContext({kind:'chapter',id:'shaosong-chapter-001',world:'shaosong'},root);
  assert.equal(chapter.url,root+'index.html?world=shaosong&chapter=shaosong-chapter-001');
  assert.equal(chapter.type,'literary');
});
test('long feedback keeps a copyable report and opens a title-only draft',()=>{
  const context=feedbackContext({kind:'general'},root);
  const report=formatFeedback(context,{...values,description:'史料'.repeat(2000)});
  const draft=issueDraft(report);
  assert.equal(draft.includesBody,false);
  assert.equal(new URL(draft.url).searchParams.has('body'),false);
  assert.ok(report.body.includes('史料'.repeat(2000)));
});
test('general public context excludes unexpected query strings and local IDs',()=>{
  const context=feedbackContext({kind:'general',page:'../../private.csv',world:'foo?secret=1',id:'private/path'},root);
  assert.equal(context.url,root+'index.html');
});
test('feedback module and stylesheet can be cached in installed app',()=>{
  for(const path of ['src/components/feedback.js','src/styles/feedback.css']){
    assert.ok(PRECACHE.includes(path));
    assert.equal(publicCacheKey(root+path,root),root+path);
  }
});
