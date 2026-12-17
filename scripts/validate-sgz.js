import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {readDatasets,findDuplicates} from './validate-data.js';

export const root = new URL('../data/sgz/',import.meta.url);
export const readSgzData = async file => JSON.parse(await readFile(new URL(file + '.json',root),'utf8'));
const key = title => title.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');

export async function verifySgz() {
  const loaded = await Promise.all([
    readDatasets(), ...['manifest','roster','profiles','events','eras','legacy-reconciliation','section-review',
      'profile-evidence','mention-queue','relationships'].map(readSgzData),
  ]);
  const [legacy,manifest,roster,profiles,data,eras,legacyAudit,reviews,editorial,mentions,related] = loaded;
  const documents = await Promise.all(manifest.volumes.map(volume =>
    readSgzData(`corpus/${String(volume.number).padStart(2,'0')}`)));
  const problems = [];
  const check = (test, message) => { if (!test) problems.push(message); };
  const unique = (items,label) => {
    const output = new Set();
    for (const id of items) {
      check(!output.has(id),`重复 ${label} ${id}`);
      output.add(id);
    }
    return output;
  };
  const paragraphs = new Map();
  const allTextIds = new Set();
  const sects = new Set();
  for (const [index,document] of documents.entries()) {
    const source = manifest.volumes[index];
    const expected = index < 30 ? '魏書' : index < 45 ? '蜀書' : '吳書';
    check(source.number === index+1 && document.number === source.number && document.book === expected &&
      source.source.revision === document.source.revision && source.source.url.includes(String(document.source.revision)),
      `卷 ${index+1} 来源或顺序无效`);
    check(source.paragraphCount === document.paragraphs.length && document.paragraphs.length > 0,`卷 ${index+1} 段落数异常`);
    for (const section of document.sections) {
      check(!sects.has(section.id),`章节重复 ${section.id}`);
      sects.add(section.id);
    }
    for (const para of document.paragraphs) {
      check(!allTextIds.has(para.id) && sects.has(para.sectionId) && (para.body || para.notes.length),`段落无效 ${para.id}`);
      allTextIds.add(para.id);
      paragraphs.set(para.id,para);
      for (const note of para.notes) {
        check(!allTextIds.has(note.id) && note.id.startsWith(para.id) && note.offset <= Array.from(para.body).length &&
          note.offset >= 0 && note.text.length > 0,`裴注编号或位置无效 ${note.id}`);
        allTextIds.add(note.id);
      }
    }
  }
  check(documents.length === 65,'卷数须为魏30、蜀15、吴20');
  const indexed = unique(roster.map(profile => profile.id),'名录 ID');
  const profileIds = unique(profiles.map(profile => profile.id),'档案 ID');
  const legacyPersonIds = new Set(legacy.people.map(person => person.id));
  const persons = new Set([...legacyPersonIds,...profiles.map(profile => profile.personId)]);
  unique(profiles.map(profile => profile.personId),'档案人物实体');
  for (const profile of profiles) {
    const opening = paragraphs.get(profile.openingParagraphId);
    check(indexed.has(profile.id) && opening?.sectionId === profile.sectionId && opening.body,`传主未接正文 ${profile.id}`);
    check(['本纪','独立传记','合传','附传'].includes(profile.category),`传主类别未知 ${profile.id}`);
    if (profile.legacyId) {
      check(legacyPersonIds.has(profile.legacyId) && profile.legacyEvidence?.note &&
        profile.personId === profile.legacyId,`旧库核对未完成 ${profile.id}`);
    }
  }
  check([...indexed].every(id => profileIds.has(id)),'存在只有姓名的名录行未建档案');
  const audit = unique(legacyAudit.map(entry => entry.personId),'旧库核对行');
  check(legacyAudit.length === legacy.people.length && [...legacyPersonIds].every(id => audit.has(id)),'旧库审计漏行');
  for (const record of Object.values(editorial)) {
    for (const item of [record.birth,record.death,...(record.affiliations ?? [])].filter(Boolean)) {
      check(paragraphs.has(item.paragraphId),`基本信息缺段落 ${item.paragraphId}`);
    }
  }
  for (const entry of [...mentions.body,...mentions.annotationOnlyCandidates]) {
    check(entry.references.length && entry.references.every(id => allTextIds.has(id)),`提及线索悬空 ${entry.label ?? entry.personId}`);
  }
  unique(related.map(edge => edge.id),'文献人物关系 ID');
  for (const edge of related) {
    check(persons.has(edge.fromPersonId) && persons.has(edge.toPersonId) &&
      paragraphs.get(edge.citation.paragraphId)?.body.includes(edge.citation.quote),
      `人物关系无原文依据 ${edge.id}`);
  }
  unique(reviews.map(review => review.personId),'逐段状态人物 ID');
  for (const review of reviews) {
    check(profiles.some(p => p.personId === review.personId && p.sectionId === review.sectionId),`逐段状态引用无效 ${review.personId}`);
  }

  const legacyEventIds = new Set(legacy.events.map(event => event.id));
  const placeLookup = new Map(legacy.places.map(place => [place.id,place]));
  const epoch = new Map(eras.map(era => [`${era.polityId}|${era.name}`,era]));
  const byRef = new Map();
  const coveredSections = new Set();
  const coveredParagraphs = new Set();
  const unresolvedActors = new Map();
  const newIds = unique(data.events.map(event => event.id),'新增史事');
  const measure = new Map();
  function validateWitness(item,eventId) {
    const c = item.citation;
    const p = paragraphs.get(c.paragraphId);
    const note = p?.notes.find(n => n.id === c.annotationId);
    const validLayer = c.layer === 'body' ? !c.annotationId && p?.body.includes(c.quote) :
      c.layer === 'annotation' && note?.text.includes(c.quote) && Boolean(c.citedWork?.trim());
    check(p && p.sectionId === c.sectionId && c.quote && validLayer &&
      c.paragraphId.startsWith(`sgz-v${String(c.volume).padStart(2,'0')}-`),`史事引文不在指定原文层 ${eventId}`);
    const ref = `${eventId}|${c.annotationId ?? c.paragraphId}|${c.quote}`;
    check(!byRef.has(ref),`重复史事出处 ${ref}`);
    byRef.set(ref,item);
    coveredSections.add(c.sectionId);
    coveredParagraphs.add(c.paragraphId);
    const vol = measure.get(c.volume) ?? {events:new Set(),paragraphs:new Set()};
    vol.events.add(eventId);
    vol.paragraphs.add(c.paragraphId);
    measure.set(c.volume,vol);
    const {time} = item;
    const unknown = ['sequence','unknown'].includes(time.precision);
    check(unknown ? time.startYear === null && time.endYear === null
      : Number.isInteger(time.startYear) && Number.isInteger(time.endYear) && time.startYear <= time.endYear,
      `纪年不完整或补了未知年 ${eventId}`);
    if (time.era) {
      const era = epoch.get(`${time.polityId}|${time.era}`);
      check(era && time.eraYear > 0 && era.startYear + time.eraYear-1 === time.startYear &&
        time.startYear <= era.endYear,`年号无效 ${eventId}`);
    }
    check(item.participants.length && item.summary,`事件缺人物或摘要 ${eventId}`);
    for (const actor of item.participants) {
      check(actor.role && (!actor.personId || persons.has(actor.personId)),`角色人物无效 ${eventId}`);
      if (!actor.personId) {
        if (!unresolvedActors.has(actor.name)) unresolvedActors.set(actor.name,new Set());
        unresolvedActors.get(actor.name).add(eventId);
      }
    }
    for (const place of item.locations) {
      check(place.name && place.role && (!place.placeId || placeLookup.has(place.placeId)) &&
        !('lat' in place || 'lon' in place),`地点依据无效 ${eventId}`);
    }
  }
  const titleIndex = new Map(legacy.events.map(event => [key(event.title),event.id]));
  const candidates = [];
  for (const event of data.events) {
    check(!legacyEventIds.has(event.id) && event.reviewStatus && event.title,`史事 ID 或状态无效 ${event.id}`);
    const signature = key(event.title);
    const earlier = titleIndex.get(signature);
    if (earlier) candidates.push({left:earlier,right:event.id,reason:'跨版本同标题候选'});
    titleIndex.set(signature,event.id);
    validateWitness({...event,time:event.primaryTime ?? event.time},event.id);
    if (event.primaryTime) check(event.primaryTime.startYear === null &&
      (event.supportingEvidence ?? []).some(witness => JSON.stringify(witness.time) === JSON.stringify(event.time)),
    `汇总纪年没有旁证 ${event.id}`);
    for (const witness of event.supportingEvidence ?? []) validateWitness(witness,event.id);
    const locations = event.locations;
    if (event.placeId) check(placeLookup.get(event.placeId)?.anchor &&
      locations.some(location => ['现场','到达'].includes(location.role) && location.placeId === event.placeId),
      `地图锚点不是实际地点角色 ${event.id}`);
  }
  for (const [id,witnesses] of Object.entries(data.existingEvidence)) {
    check(legacyEventIds.has(id) && !newIds.has(id),`旧事件关联无效 ${id}`);
    for (const witness of witnesses) validateWitness(witness,id);
  }
  // Geographic editorial links are part of the effective published map, not a
  // second set of events. Validate them and exclude mapped events from the
  // unresolved-location queue even when the reading record retains a null ID.
  const geoReview = JSON.parse(await readFile(new URL('../gazetteer/review.json',root),'utf8'));
  const geoPlaces = new Map(geoReview.places.map(place=>[place.id,place]));
  unique(geoReview.places.map(place => place.id),'地名考证索引 ID');
  const geoPrimary = new Map();
  for(const place of geoReview.places){
    if(place.anchor)check(Number.isFinite(place.anchor.lat)&&Number.isFinite(place.anchor.lon)&&
      Math.abs(place.anchor.lat)<=90&&Math.abs(place.anchor.lon)<=180,'地名坐标无效 '+place.id);
    for(const ref of place.references)check(ref.paragraphId?allTextIds.has(ref.paragraphId):Boolean(geoReview.sources[ref.source]),'地名引用无效 '+place.id);
  }
  for(const link of geoReview.eventLinks){
    check(newIds.has(link.eventId)||legacyEventIds.has(link.eventId),'地名关联事件不存在 '+link.eventId);
    check(geoPlaces.has(link.placeId)||placeLookup.has(link.placeId),'地名关联地点不存在 '+link.placeId);
    if(link.map){
      const place=geoPlaces.get(link.placeId)??placeLookup.get(link.placeId);
      check(Boolean(place)&&!geoPrimary.has(link.eventId),'主地名不存在或重复 '+link.eventId);
      geoPrimary.set(link.eventId,place);
    }
  }
  const effectiveMapped=event=>Boolean((geoPrimary.has(event.id)?geoPrimary.get(event.id):placeLookup.get(event.placeId))?.anchor);
  const dated = data.events.filter(event => Number.isInteger(event.time.startYear));
  candidates.push(...findDuplicates([...legacy.events,...dated]).filter(pair => newIds.has(pair.left) || newIds.has(pair.right)));

  const primarySubjects = roster.filter(profile => profile.category !== '附传').length;
  const allHistoricalEvents = legacy.events.length + data.events.length;
  const mapped = data.events.filter(effectiveMapped).length;
  const stats = {
    volumes:documents.length,
    paragraphs:paragraphs.size,
    annotations:documents.reduce((n,volume) => n + volume.annotationCount,0),
    primarySubjects,
    primaryProfiles:profiles.filter(profile => profile.category !== '附传').length,
    appendedSubjects:profiles.filter(profile => profile.category === '附传').length,
    allProfiles:profiles.length,
    reviewedLegacyPeople:legacyAudit.length,
    matchedLegacyPeople:profiles.filter(profile => profile.legacyId).length,
    biographiesWithExtraction:profiles.filter(profile => coveredSections.has(profile.sectionId)).length,
    readThroughBiographies:reviews.length,
    paragraphsWithExtraction:coveredParagraphs.size,
    newEvents:data.events.length,
    linkedOldEvents:Object.keys(data.existingEvidence).length,
    allHistoricalEvents,
    eventsWithParagraph:Object.keys(data.existingEvidence).length + data.events.length,
    mappedNewEvents:mapped,
    mappedHistoricalEvents:mapped + legacy.events.filter(effectiveMapped).length,
    unmappedNewEvents:data.events.length-mapped,
    sequenceEvents:data.events.filter(event => event.time.precision === 'sequence').length,
    unknownTimeEvents:data.events.filter(event => event.time.precision === 'unknown').length,
    pendingReviews:data.events.filter(event => event.reviewStatus.includes('待')).length,
    addedRelationships:related.length,
    unresolvedActors:unresolvedActors.size,
    mentionCandidates:mentions.body.length,
    annotationCandidates:mentions.annotationOnlyCandidates.length,
    perVolume:documents.map(volume => ({
      number:volume.number,book:volume.book,title:volume.title,
      paragraphs:volume.paragraphCount,annotations:volume.annotationCount,
      primary:profiles.filter(p => p.volume === volume.number && p.category !== '附传').length,
      appended:profiles.filter(p => p.volume === volume.number && p.category === '附传').length,
      extractedEvents:measure.get(volume.number)?.events.size ?? 0,
      extractedParagraphs:measure.get(volume.number)?.paragraphs.size ?? 0,
      readThrough:reviews.filter(p => p.sectionId.startsWith(volume.id)).length,
    })),
  };
  const pending = {
    biographies:profiles.filter(profile => !reviews.some(review => review.personId === profile.personId)).map(profile => ({
      id:profile.id,personId:profile.personId,name:profile.name,volume:profile.volume,sectionId:profile.sectionId,
      status:coveredSections.has(profile.sectionId) ? '已有部分段落事件' : '待初提'
    })),
    unmappedEvents:data.events.filter(event => !effectiveMapped(event)).map(event => ({
      id:event.id,title:event.title,locations:event.locations
    })),
    unresolvedActors:[...unresolvedActors].map(([name,ids]) => ({name,events:[...ids]})),
  };
  return {problems,candidates,stats,pending};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {problems,candidates,stats,pending} = await verifySgz();
  if (process.argv.includes('--write') && !problems.length && !candidates.length) {
    for (const [file,value] of [['coverage',stats],['pending',pending]]) {
      await writeFile(new URL(file+'.json',root),JSON.stringify(value,null,2)+'\n');
    }
  }
  if (process.argv.includes('--check')) {
    for (const [file,value] of [['coverage',stats],['pending',pending]]) {
      if (await readFile(new URL(file+'.json',root),'utf8') !== JSON.stringify(value,null,2)+'\n')
        problems.push(file+'.json 与源数据不一致，请运行 python3 scripts/sgz.py check --write');
    }
  }
  const {perVolume,...totals} = stats;
  console.log(JSON.stringify({problems,candidates,totals},null,2));
  if (problems.length || candidates.length) process.exitCode = 1;
}
