export const byId = id => document.getElementById(id);

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', new URL(`../../assets/icons.svg#${name}`, import.meta.url).href);
  svg.append(use);
  return svg;
}

export function archiveLink(title,href,embedded=false) {
  const link=element('a','',title);
  link.href=href;
  if(embedded)link.target='_top';
  return link;
}
