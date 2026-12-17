import {loadCatalog,dateText} from './utils/catalog.js';
import {biographyHref,readSgz,geographyRole,annotationLabel} from './utils/sgz.js';
import {eventHref,personHref} from './utils/links.js';
import {byId,element} from './utils/dom.js';

function link(label,href,external = false) {
  const result = element('a','',label);
  result.href = href;
  if (external) {
    result.target = '_blank';
    result.rel = 'noopener noreferrer';
  }
  return result;
}

function appendReview(parent, review) {
  if (!review) return;
  const details = element('details','segment-review');
  details.append(element('summary','profile-muted',`精读记录 · ${review.reading} · 地名${review.geography}`),
    element('p','',review.note));
  parent.append(details);
}

function originalParagraph(paragraph, evidence, reviews) {
  const block = element('section','original-paragraph');
  block.id = paragraph.id;
  const label = element('a','paragraph-id',paragraph.id);
  label.href = `#${paragraph.id}`;
  block.append(label);
  if (paragraph.body) block.append(element('p','classical',paragraph.body));
  appendReview(block, reviews[paragraph.id]);
  if (paragraph.notes.length) {
    const annotations = element('details','original-notes');
    annotations.append(element('summary','',`裴松之注 · ${paragraph.notes.length} 段`));
    for (const note of paragraph.notes) {
      const text = element('p','classical note-text',note.text);
      text.id = note.id;
      annotations.append(text);
      appendReview(annotations, reviews[note.id]);
    }
    block.append(annotations);
  }
  if (evidence.length) {
    const summaries = element('section','paragraph-summary');
    summaries.append(element('h4','','现代汉语摘要'));
    for (const {event,item} of evidence) {
      const entry = element('div','paragraph-event');
      entry.append(link(event.title,eventHref(event.id)),element('p','',item.summary));
      if (item.citation.layer === 'annotation') {
        entry.append(link(annotationLabel(item.citation),`#${item.citation.annotationId}`));
      }
      const date = dateText(item.time);
      entry.append(element('div','profile-muted',item.time.original && !['day','month'].includes(item.time.precision)
        ? `${date} · ${item.time.original}` : date));
      if (item.locations.length) {
        const locations = item.locations.map(location => `${geographyRole(location.role)} ${location.name}`).join(' · ');
        entry.append(element('div','profile-muted',locations));
      }
      if (event.place.anchor) {
        const mapLink = link('查看地图地点 ↗',eventHref(event.id));
        mapLink.className = 'paragraph-id';
        entry.append(mapLink);
      }
      summaries.append(entry);
    }
    block.append(summaries);
  }
  return block;
}

async function start() {
  const catalogPromise = loadCatalog();
  const coveragePromise = readSgz('coverage');
  const requested = new URLSearchParams(location.search);
  const selected = Math.min(65,Math.max(1,parseInt(requested.get('volume'),10) || 1));
  const [catalog,coverage,volume,progress] = await Promise.all([
    catalogPromise,coveragePromise,readSgz(`corpus/${String(selected).padStart(2,'0')}`),
    readSgz('audit/reading-progress').catch(() => ({})),
  ]);
  const {profiles,volumes} = catalog.sgz;
  const biography = profiles.find(profile => profile.volume === selected && profile.id === requested.get('bio'));
  const activeProfiles = profiles.filter(profile => profile.volume === selected);
  const bookControl = byId('sgz-book');
  const volumeControl = byId('sgz-volume');
  bookControl.value = volume.book;
  for (const row of volumes.values()) {
    if (row.book !== volume.book) continue;
    const option = element('option','',`卷${row.number} ${row.title}`);
    option.value = row.number;
    volumeControl.append(option);
  }
  volumeControl.value = selected;
  bookControl.onchange = () => {
    const first = [...volumes.values()].find(row => row.book === bookControl.value);
    location.href = `./sgz.html?volume=${first.number}`;
  };
  volumeControl.onchange = () => { location.href = `./sgz.html?volume=${volumeControl.value}`; };
  byId('volume-heading').textContent = `卷${selected} · ${volume.title}`;
  const sources = byId('volume-sources');
  sources.append(element('p','profile-muted',`${volume.book}${volume.bookNumber} · 中文维基文库点校本 · 修订 ${volume.source.revision}`),
    link('查看维基文库固定版本 ↗',volume.source.url,true));
  sources.append(element('span','source-license','公开转录 '),
    link('CC BY-SA 4.0',catalog.sgz.manifest.license.url,true));
  document.title = `卷${selected} · ${volume.title} · 千古舆图 · ChronoAtlas`;
  const nav = byId('biography-nav');
  nav.append(link('阅读本卷全部段落',`./sgz.html?volume=${selected}`));
  const list = element('ul','biography-index');
  for (const profile of activeProfiles) {
    const item = element('li');
    const biographyLink = link(profile.name,biographyHref(profile));
    if (biography?.id === profile.id) biographyLink.setAttribute('aria-current','page');
    item.append(biographyLink,element('small','profile-muted',profile.category));
    list.append(item);
  }
  nav.append(list);
  if (biography) {
    const profile = catalog.sgz.profilesByPerson.get(biography.personId);
    byId('selected-profile').append(element('h3','',biography.name),
      link('查看人物档案与活动地图 ↗',personHref(biography.personId)),
      element('p','profile-muted',profile.review?.status ?? '此传逐段事件提取待推进，原文可阅读。'));
  }
  const byParagraph = new Map();
  for (const event of catalog.records) {
    for (const item of event.originalEvidence ?? []) {
      const paragraph = item.citation.paragraphId;
      if (item.citation.volume !== volume.number) continue;
      if (!byParagraph.has(paragraph)) byParagraph.set(paragraph,[]);
      byParagraph.get(paragraph).push({event,item});
    }
  }
  const sectionTitles = new Map(volume.sections.map(section => [section.id,section.title]));
  const reviews = Object.fromEntries(Object.entries(progress).filter(([, row]) =>
    String(volume.source.revision) === row.revision));
  const target = byId('paragraphs');
  let previous = '';
  for (const paragraph of volume.paragraphs) {
    if (biography && paragraph.sectionId !== biography.sectionId) continue;
    if (!biography && previous !== paragraph.sectionId && !paragraph.sectionId.endsWith('-s00')) {
      target.append(element('h3','',sectionTitles.get(paragraph.sectionId)));
    }
    previous = paragraph.sectionId;
    target.append(originalParagraph(paragraph,byParagraph.get(paragraph.id) ?? [],reviews));
  }

  const stats = [
    ['已建立语料',`${coverage.volumes}/65 卷`],
    ['主要传主档案',`${coverage.primaryProfiles}/${coverage.primarySubjects} 人`],
    ['已索引附传',`${coverage.appendedSubjects} 人`],
    ['有段落级史事的传记',`${coverage.biographiesWithExtraction} 篇`],
    ['正文通读并初提',`${coverage.readThroughBiographies} 篇`],
    ['新增源文史事',`${coverage.newEvents} 条`],
    ['全库有地图锚点',`${coverage.mappedHistoricalEvents}/${coverage.allHistoricalEvents} 条`],
    ['有地图锚点的新增史事',`${coverage.mappedNewEvents} 条`],
    ['仅知先后 / 年代未详',`${coverage.sequenceEvents} / ${coverage.unknownTimeEvents} 条`],
    ['新增史事待定位',`${coverage.unmappedNewEvents} 条`],
    ['全库有段落原始出处',`${coverage.eventsWithParagraph}/${coverage.allHistoricalEvents} 条`],
    ['新增史事待专题复核',`${coverage.pendingReviews} 条`],
  ];
  for (const [label,value] of stats) byId('coverage-stats').append(element('dt','',label),element('dd','',value));
  function revealAnchor() {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash) {
    const anchor = document.getElementById(hash);
    if (anchor?.closest('details')) anchor.closest('details').open = true;
    anchor?.scrollIntoView();
  }
  }
  revealAnchor();
  window.addEventListener('hashchange',revealAnchor);
}

start().catch(error => {
  console.error(error);
  const notice = byId('corpus-error');
  notice.textContent = '文献目录未能加载。请通过本地 HTTP 服务访问，或刷新重试。';
  notice.hidden = false;
});
