const root = new URL('../../data/sgz/',import.meta.url);

export async function readSgz(file) {
  const response = await fetch(new URL(file + '.json',root),{cache:'no-cache'});
  if (!response.ok) throw new Error(`${file} HTTP ${response.status}`);
  return response.json();
}

export const paragraphHref = (volume,id) => `./sgz.html?volume=${volume}#${encodeURIComponent(id)}`;
export const biographyHref = profile => `./sgz.html?volume=${profile.volume}&bio=${encodeURIComponent(profile.id)}`;

export function annotationLabel(citation) {
  return citation.citedWork.startsWith('裴松之') ? citation.citedWork : `裴松之注引${citation.citedWork}`;
}

export function corpusReference(citation, volumes) {
  const volume = volumes.get(citation.volume);
  return {
    label:`《三国志》卷${citation.volume} · ${volume.title}${citation.layer === "annotation" ? ` · ${annotationLabel(citation)}` : ""}`,
    locator:`${citation.annotationId ?? citation.paragraphId} · ${citation.quote}`,
    url:paragraphHref(citation.volume,citation.annotationId ?? citation.paragraphId),
    editionUrl:volume.source.url,
    workTitle:'三国志',
    sourceType:'正史',
    internal:true,
  };
}

const orderByTime = (a,b) => (a.time.startYear ?? Infinity) - (b.time.startYear ?? Infinity) ||
  (a.sourceOrder ?? 0) - (b.sourceOrder ?? 0);

const geoRole = {'现场':'事件发生地点','籍贯':'籍贯','出发':'出发地点','到达':'到达地点',
  '辖地':'任职辖地','途经':'途经地点','述及':'仅见于叙述','计划到达':'计划到达地点'};

export const geographyRole = role => geoRole[role] ?? role;

export function addSgz(catalog, manifest, profiles, facts, editorial, reviews, relationships = []) {
  const volumes = new Map(manifest.volumes.map(volume => [volume.number,volume]));
  const profilesByPerson = new Map();
  const reviewByPerson = new Map(reviews.map(review => [review.personId,review]));
  for (const profile of profiles) {
    const id = profile.personId;
    const record = catalog.personIndex.get(id);
    if (record) {
      record.aliases = [...new Set([...record.aliases,...(profile.aliases ?? []),profile.name].filter(alias => alias !== record.name))];
    } else {
      const aliases = (profile.aliases ?? []).filter(name => name !== profile.name);
      if (profile.courtesyName) aliases.push(profile.courtesyName);
      const person = {id,name:profile.name,aliases};
      catalog.people.push(person);
      catalog.personIndex.set(id,person);
    }
    const person = catalog.personIndex.get(id);
    if (profile.courtesyName && !person.aliases.includes(profile.courtesyName)) person.aliases.push(profile.courtesyName);
    const evidence = editorial[id] ?? {};
    profilesByPerson.set(id,{...profile,evidence,review:reviewByPerson.get(id)});
  }
  const places = new Map(catalog.places.map(place => [place.id,place]));
  const periods = catalog.periods;
  function witness(item) {
    return {...item, reference:corpusReference(item.citation,volumes)};
  }
  function mergeParticipants(event, items) {
    const edges = new Map(event.participations.map(edge => [edge.personId,edge]));
    const unresolved = new Map();
    for (const item of items) for (const row of item.participants) {
      if (!row.personId) {
        unresolved.set(row.name,row);
        continue;
      }
      const edge = edges.get(row.personId);
      const roles = [...new Set([...(edge?.roles ?? []),row.role])];
      edges.set(row.personId,{...edge,personId:row.personId,person:catalog.personIndex.get(row.personId),roles,
        presence:edge?.presence === 'attested' || row.presence === 'attested' ? 'attested' : 'unspecified',
        activityTime:edge?.activityTime ?? (row.presence === 'attested' && item.time.startYear !== null ? item.time : undefined)});
    }
    event.participations = [...edges.values()];
    event.people = event.participations.map(edge => edge.person);
    event.personIds = event.participations.map(edge => edge.personId);
    event.unresolvedPeople = [...unresolved.values()];
  }
  for (const [id,items] of Object.entries(facts.existingEvidence)) {
    const event = catalog.eventIndex.get(id);
    if (!event) throw new Error(`Missing linked event ${id}`);
    event.originalEvidence = items.map(witness);
    mergeParticipants(event,items);
  }
  const newEvents = facts.events.map(fact => {
    const place = places.get(fact.placeId) ?? {
      id:null, ancientName:fact.locations.find(location => ['现场','到达'].includes(location.role))?.name ?? '地点待考',
      region:null, anchor:null, candidates:[], evidence:[],
    };
    // Bibliographic dates keep their original calendar. Map filters use the
    // stated historical year only when that year intersects the display window.
    const year = fact.time.startYear;
    const era = periods.find(period => year >= period.startYear && year <= period.endYear);
    const items = [{...fact,time:fact.primaryTime ?? fact.time},...(fact.supportingEvidence ?? [])];
    const event = {...fact,kind:'historical',sourceType:'正史',detail:fact.summary,
      time:{...fact.time,kind:'event'},periodId:era?.id,period:era,
      place, polities:[],polityIds:fact.time.polityId ? [fact.time.polityId] : [],
      references:items.map(item => corpusReference(item.citation,volumes)), accounts:[],
      originalEvidence:items.map(witness),participations:[],
      geography:{precision:fact.placeId ? 'regional' : 'unknown',
        note:fact.placeId ? '沿用已考订到区域的地图锚点，古代事件确址待考。' : '原典地点或地点角色见下方出处。当前未采用地图坐标。'},
    };
    mergeParticipants(event,items);
    return event;
  });

  const readings = [...catalog.events,...newEvents].sort(orderByTime);
  const eventsByPerson = new Map();
  for (const event of readings) {
    for (const evidence of event.originalEvidence ?? []) {
      if (evidence.variantAccount) {
        event.accounts.push({description:evidence.summary, references:[evidence.reference]});
        event.reviewStatus = '史料存异';
      }
    }
    catalog.eventIndex.set(event.id,event);
    for (const id of event.personIds) {
      if (!eventsByPerson.has(id)) eventsByPerson.set(id,[]);
      eventsByPerson.get(id).push(event);
    }
  }
  catalog.eventsByPerson = eventsByPerson;
  catalog.records = readings;
  catalog.events = readings.filter(event => event.time.startYear !== null &&
    event.time.startYear <= periods.at(-1).endYear && event.time.endYear >= periods[0].startYear);
  catalog.relationships.push(...relationships.map(edge => ({...edge, references:[corpusReference(edge.citation,volumes)]})));
  catalog.sgz = {manifest,volumes,profiles,profilesByPerson,facts};
  return catalog;
}
