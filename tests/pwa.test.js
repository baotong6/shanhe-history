import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {PRECACHE,SHELL,UPDATE_RESOURCES,CACHE_VERSION,publicCacheKey,versionToken} from '../src/pwa-resources.js';

const root=new URL('../',import.meta.url);
const scope='https://baotong6.github.io/shanhe-history/';
const local=file=>new URL(file,root);

test('install manifest is subpath-safe, its PNG icons and the complete allowlisted core exist',async()=>{
  const manifest=JSON.parse(await readFile(local('manifest.webmanifest'),'utf8'));
  assert.equal(manifest.id,'./');
  assert.equal(new URL(manifest.start_url,scope).href,scope);
  assert.equal(new URL(manifest.scope,scope).href,scope);
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.prefer_related_applications,false);
  for(const size of [192,512]){
    const icon=manifest.icons.find(x=>x.sizes===size+'x'+size&&x.purpose==='any');
    assert.ok(icon);
    const png=await readFile(local(icon.src));
    assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
  }
  const mask=manifest.icons.find(x=>x.purpose==='maskable');
  assert.ok(mask);
  const png=await readFile(local(mask.src));
  assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),512);
  for(const name of ['index.html','person.html','sgz.html']){
    const html=await readFile(local(name),'utf8');
    assert.match(html,/rel="manifest" href="\.\/manifest\.webmanifest"/);
    assert.match(html,/src="\.\/src\/pwa\.js"/);
  }
  assert.equal(new Set(SHELL).size,SHELL.length);
  for(const resource of [...PRECACHE,...SHELL,...UPDATE_RESOURCES])await access(local(resource));
  for(let n=1;n<=65;n++)await access(local('data/sgz/corpus/'+String(n).padStart(2,'0')+'.json'));
});

test('public cache canonicalizes deep links, rejects out-of-scope URLs and private data',()=>{
  assert.equal(publicCacheKey(scope+'?event=sgz-cao-rui-mobei-233',scope),scope+'index.html');
  assert.equal(publicCacheKey(scope+'person.html?id=p-0124',scope),scope+'person.html');
  assert.equal(publicCacheKey(scope+'sgz.html?volume=3#sgz-v03-p0016',scope),scope+'sgz.html');
  assert.equal(publicCacheKey(scope+'data/sgz/corpus/65.json',scope),scope+'data/sgz/corpus/65.json');
  for(const url of [
    scope+'dataverse_files/v6_time_cnty_pts_utf_wgs84.zip',
    scope+'local-research/private.sqlite',
    scope+'data/gazetteer/private.csv',
    scope+'data/gazetteer/private.json',
    scope+'data/sgz/corpus/66.json',
    'https://baotong6.github.io/another-app/index.html',
    'https://baotong6.github.io/shanhe-history-copy/data/sgz/events.json',
    'https://tile.openstreetmap.org/3/4/2.png',
  ])assert.equal(publicCacheKey(url,scope),null,url);
  assert.equal(publicCacheKey('http://127.0.0.1:8000/?person=p-0124','http://127.0.0.1:8000/'),'http://127.0.0.1:8000/index.html');
  assert.notEqual(versionToken(new Headers({'etag':'"old"'})),versionToken(new Headers({'etag':'"new"'})));
  assert.equal(versionToken(new Headers({'last-modified':'Thu, 01 Jan 1970 00:00:00 GMT','content-length':'10'})),'modified:Thu, 01 Jan 1970 00:00:00 GMT;size:10');
  assert.equal(versionToken(new Headers()),null);
});

test('actual worker handlers use online updates without a worker version change, offline fallback, and narrowly scoped cache maintenance',async()=>{
  const original={self:globalThis.self,caches:globalThis.caches,fetch:globalThis.fetch};
  const handlers=new Map(),storage=new Map(),notifications=[];
  const prefix='chronoatlas-'+encodeURIComponent(new URL(scope).pathname)+'-';
  let network='online',revision='first',activated=false,claimed=false;
  async function getCache(name){
    if(!storage.has(name))storage.set(name,new Map());
    const values=storage.get(name);
    return {
      async addAll(requests){
        for(const request of requests){
          const response=await globalThis.fetch(request);
          if(!response.ok)throw Error('cache.addAll failed');
          values.set(request.url,response.clone());
        }
      },
      async match(key){return values.get(String(key))?.clone();},
      async put(key,response){values.set(String(key),response.clone());},
      async delete(key){return values.delete(String(key));},
    };
  }
  globalThis.self={
    registration:{scope},addEventListener:(type,fn)=>handlers.set(type,fn),
    clients:{claim:async()=>{claimed=true;},get:async()=>({postMessage:m=>notifications.push(m)})},
    skipWaiting:async()=>{activated=true;},
  };
  globalThis.caches={open:getCache,keys:async()=>[...storage.keys()],delete:async key=>storage.delete(key)};
  globalThis.fetch=async (request,opts)=>{
    const path=new URL(request.url??request).pathname;
    if(network==='offline')throw Error('network unavailable');
    if(network==='server-error')return new Response('unavailable',{status:503});
    if(network==='removed')return new Response('removed',{status:404});
    if(opts)assert.equal(opts.cache,'no-store');
    return new Response(path+' '+revision);
  };
  function lifecycle(name,extra={}){
    let promise;handlers.get(name)({...extra,waitUntil:p=>{promise=p;}});
    return promise;
  }
  function request(url,mode='cors',method='GET'){
    let response;
    handlers.get('fetch')({request:{url,method,mode,headers:new Headers()},clientId:'client',respondWith:p=>{response=p;}});
    return response;
  }
  try{
    await import('../sw.js');
    await lifecycle('install');
    assert.ok(storage.has(prefix+CACHE_VERSION));
    assert.equal(storage.get(prefix+CACHE_VERSION).size,PRECACHE.length);
    storage.set(prefix+'older',new Map());storage.set('unrelated-site',new Map());
    await lifecycle('activate');
    assert.ok(claimed);assert.ok(!storage.has(prefix+'older'));assert.ok(storage.has('unrelated-site'));
    const data=scope+'data/sgz/events.json';
    assert.match(await (await request(data)).text(),/first$/);
    revision='published-next-volume';
    assert.match(await (await request(data)).text(),/published-next-volume$/);
    network='offline';
    assert.match(await (await request(data)).text(),/published-next-volume$/);
    assert.match(await(await request(scope+'person.html?id=p-0124','navigate')).text(),/person\.html first$/);
    assert.match(await(await request(scope+'?event=sgz-cao-rui-mobei-233','navigate')).text(),/index\.html first$/);
    assert.equal(notifications.at(-1).type,'CHRONOATLAS_CACHED_CONTENT');
    assert.equal((await request(scope+'data/sgz/corpus/65.json')).type,'error');
    assert.equal(request(scope+'dataverse_files/private.sqlite'),undefined);
    assert.equal(request('https://tile.openstreetmap.org/5/20/12.png'),undefined);
    assert.equal(request(data,'cors','HEAD'),undefined);
    network='server-error';
    assert.match(await(await request(data)).text(),/published-next-volume$/);
    network='removed';
    assert.equal((await request(data)).status,404);
    network='offline';
    assert.equal((await request(data)).type,'error');
    await lifecycle('message',{data:{type:'CHRONOATLAS_ACTIVATE_UPDATE'}});
    assert.ok(activated);
  }finally{Object.assign(globalThis,original);}
});
