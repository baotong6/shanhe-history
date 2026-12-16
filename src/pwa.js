import {UPDATE_RESOURCES,versionToken} from './pwa-resources.js';

const base=new URL('../',import.meta.url);
const display=matchMedia('(display-mode: standalone)');
const supportsWorker='serviceWorker' in navigator&&window.isSecureContext;
const navigation=document.querySelector('.top-actions');
let installEvent=null;
let registration=null;
let cachedContent=!navigator.onLine;
let updateAvailable=false;
let workerReady=false;
let checking=false;
let lastCheck=0;
let registrationFailed=false;
let installedThisSession=false;
let reloading=false;
const versions=new Map();

function standalone(){return display.matches||navigator.standalone===true;}
function button(text,className=''){
  const control=document.createElement('button');
  control.type='button';control.className=className;control.textContent=text;
  return control;
}

const action=button('安装','nav-button app-action');
action.id='app-action';
action.setAttribute('aria-haspopup','dialog');
const dialog=document.createElement('dialog');
dialog.id='app-dialog';
dialog.setAttribute('aria-labelledby','app-title');
const heading=document.createElement('h2');
heading.id='app-title';heading.textContent='千古舆图应用';
const closeForm=document.createElement('form');
closeForm.method='dialog';
const close=button('关闭','text-button app-close');
close.type='submit';closeForm.append(close);
const notice=document.createElement('p');
notice.id='app-status';notice.setAttribute('role','status');
const instructions=document.createElement('p');
instructions.id='app-install-help';
const install=button('安装应用','app-primary');
install.id='app-install';install.hidden=true;
const refresh=button('刷新内容','app-primary');
refresh.id='app-refresh';
const check=button('检查更新','app-secondary');
check.id='app-check';
const buttons=document.createElement('div');
buttons.className='app-controls';buttons.append(install,refresh,check);
const offlineInfo=document.createElement('p');
offlineInfo.className='app-muted';
offlineInfo.textContent='联网时优先加载网站最新内容；离线时使用已保存的公开数据和地形。未打开过的文献卷次、现代街道图以及外部参考链接可能需要网络。';
dialog.append(closeForm,heading,notice,instructions,buttons,offlineInfo);
document.body.append(dialog);
navigation?.append(action);

function showState(){
  const offline=!navigator.onLine||cachedContent;
  action.textContent=offline?'离线':updateAvailable?'有更新':standalone()||installedThisSession?'应用':'安装';
  action.classList.toggle('app-attention',offline||updateAvailable);
  action.setAttribute('aria-label',offline?'应用状态：当前可能为离线内容':updateAvailable?'应用有更新，打开更新菜单':standalone()||installedThisSession?'应用与更新':'安装千古舆图');
  notice.textContent=offline?'当前可能显示已保存内容，重新联网后请刷新。':
    updateAvailable?'已检测到网站或应用更新，刷新即可读取新内容。':
    checking?'正在检查网站更新…':
    workerReady?'已准备离线缓存，联网浏览将优先获取最新内容。':
    registrationFailed?'应用缓存暂未准备成功；普通在线浏览仍可用。':
    supportsWorker?'联网浏览可获取最新内容，正在准备离线功能。':'在线浏览可用；此环境不支持离线安装。';
  instructions.textContent=standalone()?'已在独立应用窗口运行。':
    installedThisSession?'已完成安装，可从设备桌面打开。':
    installEvent?'可将千古舆图安装到设备，桌面图标将直接打开历史地图。':
    'Android：在 Chrome 菜单中选择“安装应用”或“添加到主屏幕”。iPhone：在 Safari 的分享菜单中选择“添加到主屏幕”。';
  install.hidden=standalone()||!installEvent;
  check.disabled=checking||!navigator.onLine;
  refresh.textContent=updateAvailable?'立即更新':'刷新内容';
  // This state changes only after actual checks or worker messages.
}

function openDialog(){showState();if(!dialog.open)dialog.showModal();}
action.addEventListener('click',openDialog);

window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installEvent=event;
  showState();
});
window.addEventListener('appinstalled',()=>{
  installedThisSession=true;installEvent=null;
  showState();
});
display.addEventListener?.('change',showState);
install.addEventListener('click',async()=>{
  if(!installEvent)return;
  const event=installEvent;
  installEvent=null;install.disabled=true;
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    // The browser may reject a prompt; its own install menu remains available.
  } finally {install.disabled=false;showState();}
});

async function requestVersion(path){
  const res=await fetch(new URL(path,base),{method:'HEAD',cache:'no-store'});
  if(!res.ok)return null;
  return versionToken(res.headers);
}

async function checkUpdates({manual=false}={}){
  if(checking||!navigator.onLine||(!manual&&document.visibilityState!=='visible'))return;
  if(!manual&&Date.now()-lastCheck<10000)return;
  checking=true;lastCheck=Date.now();showState();
  let successful=0;
  try {
    // The same HTML can be kept open for hours in an installed app. Compare
    // validators against those observed on this page; never reload without a
    // user's action (they may be reading a passage or have private data open).
    await Promise.all(UPDATE_RESOURCES.map(async path=>{
      try {
        const token=await requestVersion(path);
        if(!token)return;
        successful++;
        if(versions.has(path)&&versions.get(path)!==token)updateAvailable=true;
        if(!versions.has(path))versions.set(path,token);
      } catch {}
    }));
    if(registration){
      try { await registration.update(); } catch {}
      if(registration.waiting)updateAvailable=true;
    }
  } finally {
    checking=false;showState();
    if(manual&&!updateAvailable&&!cachedContent&&navigator.onLine){
      notice.textContent=successful?'已检查网站资源，未发现新的版本。也可以直接刷新。':'暂时无法确认网站版本，请尝试刷新。';
    }
  }
}

function reloadContent(){
  if(reloading)return;
  // A data-only update does not require replacing the service worker.
  reloading=true;refresh.disabled=true;
  if(registration?.waiting){
    registration.waiting.postMessage({type:'CHRONOATLAS_ACTIVATE_UPDATE'});
    // If a browser does not deliver controllerchange, a normal reload
    // still retrieves live resources under the old network-first worker.
    setTimeout(()=>location.reload(),3500);
  } else location.reload();
}
refresh.addEventListener('click',reloadContent);
check.addEventListener('click',()=>checkUpdates({manual:true}));

if(supportsWorker){
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='CHRONOATLAS_CACHED_CONTENT'){
      cachedContent=true;showState();
    }
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloading)location.reload();
    else {workerReady=true;showState();checkUpdates();}
  });
  navigator.serviceWorker.register(new URL('sw.js',base),{scope:base.href,type:'module',updateViaCache:'none'})
    .then(reg=>{
      registration=reg;registrationFailed=false;
      if(reg.waiting)updateAvailable=true;
      if(reg.active)workerReady=true;
      reg.addEventListener('updatefound',()=>{
        const installing=reg.installing;
        installing?.addEventListener('statechange',()=>{
          if(installing.state==='installed'&&navigator.serviceWorker.controller){
            updateAvailable=true;showState();
          }
        });
      });
      navigator.serviceWorker.ready.then(()=>{workerReady=true;showState();});
      showState();
    }).catch(()=>{
      // Failed registration must not affect the website itself.
      registrationFailed=true;showState();
    });
}

window.addEventListener('online',()=>{
  // The page can still contain previously cached content after reconnection.
  // Show the refresh option instead of claiming a reload has happened.
  showState();checkUpdates({manual:true});
});
window.addEventListener('offline',()=>{cachedContent=true;showState();});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible')checkUpdates();
});
window.addEventListener('pageshow',event=>{if(event.persisted)checkUpdates();});
window.addEventListener('focus',()=>checkUpdates());
setInterval(()=>checkUpdates(),90000);
showState();
checkUpdates();
