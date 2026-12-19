import {byId, element} from '../utils/dom.js';
import {searchCatalog} from './index.js';

const KINDS = {ancient:'古地名', modern:'现代', person:'人物', event:'事件'};

export function mountSearch(catalog, choose, lookup=(q,scope)=>searchCatalog(catalog,q,scope)) {
  const form = byId('search-form');
  const input = byId('query');
  const popup = byId('search-results');
  const scope = byId('ancient-search');
  let options = [];
  let items = [];

  let revision=0;
  function close() {
    revision++;
    popup.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  }

  function select(result) {
    close();
    input.blur();
    choose(result);
  }

  async function render() {
    const ticket=++revision;
    items=[];
    const ancientOnly = scope.getAttribute('aria-pressed') === 'true';
    const q=input.value.trim();
    if(!q){close();return;}
    try {
      const matches=await lookup(q,ancientOnly);
      if(ticket!==revision)return;
      items=matches;
    } catch {
      if(ticket!==revision)return;
      popup.replaceChildren(element('p','empty','检索索引暂时无法读取，请重试。'));
      popup.hidden=false;input.setAttribute('aria-expanded','true');return;
    }
    popup.replaceChildren();
    options = items.map(item => {
      const button = element('button',`search-result${item.isParent?' search-parent':''}${item.isChild?' search-child':''}`);
      button.type = 'button';
      const label = element('span', '', item.title);
      if(item.subtitle) label.append(element('small','',item.subtitle));
      button.append(element('span','search-kind',item.isChild?'子地点':item.isParent?'主地点':KINDS[item.kind]), label);
      button.onclick = () => select(item);
      popup.append(button);
      return button;
    });
    const hasQuery = !!input.value.trim();
    if (!items.length && hasQuery) {
      const message = element('p','empty','本地索引暂无匹配。');
      const link = element('a','', ' 查看现代地名 ↗');
      link.href = `https://www.openstreetmap.org/search?query=${encodeURIComponent(input.value.trim())}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (!ancientOnly && catalog.world!=='shaosong') message.append(link);
      popup.append(message);
    }
    popup.hidden = !hasQuery;
    input.setAttribute('aria-expanded', String(hasQuery));
  }

  input.oninput = render;
  input.onfocus = render;
  scope.onclick = () => {
    const active = scope.getAttribute('aria-pressed') !== 'true';
    scope.setAttribute('aria-pressed', String(active));
    input.placeholder = active ? (catalog.world==='shaosong'?'搜索地点':'搜索全部历史地名') : '搜索地名、人物或事件';
    input.setAttribute('aria-label', input.placeholder);
    input.focus();
    render();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (items.length) select(items[0].preferredChild ?? items[0]);
  };
  function handleKeys(event) {
    if (event.key === 'Escape' && !popup.hidden) {
      event.preventDefault();
      event.stopPropagation();
      input.focus();
      close();
    }
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && !popup.hidden && options.length) {
      event.preventDefault();
      const index = options.indexOf(document.activeElement);
      const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? options.length - 1 : index - 1;
      (options[next] ?? input).focus();
    }
  }
  form.onkeydown = handleKeys;
  popup.onkeydown = handleKeys;
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.search')) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.search')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !event.target.closest('input, textarea, select, [contenteditable]') && !byId('about').open) {
      event.preventDefault();
      input.focus();
    }
  });
}
