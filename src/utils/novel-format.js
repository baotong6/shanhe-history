// Reader-facing dates and chapter labels; the catalog retains the original
// editorial time and geographic metadata for internal indexing.
export function novelDate(event) {
  const t=event.time;
  if(t.original){
    return t.original.replace(/；[^；]*索引.*$/,'')
      .replace(/（[^）]*(?:追述|倒推|推定|日未详|据次章|回溯)[^）]*）/g,'').trim();
  }
  return t.startYear===t.endYear?`${t.startYear}年`:`${t.startYear}—${t.endYear}年`;
}
export function novelChapter(event,catalog) {
  const c=catalog.chapters.find(ch=>ch.number===event.chapter);
  return c?`第${c.volume??1}卷 · 第${c.volumeChapter??c.number}章`:`第${event.chapter}章`;
}
export function novelBio(bio) {
  if(!bio||bio==='《绍宋》小说人物；本档案仅依据已录入章回。')return '';
  return bio.replace(/（小说人物档案，非正史定论。）/g,'').replace(/（小说人物档案，非正史定论）/g,'').trim();
}
