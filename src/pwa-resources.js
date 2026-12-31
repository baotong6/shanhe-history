// Explicitly allowlist only the public resources used by the app. Do not
// precache directories, local research imports, or third-party map tiles.
export const CACHE_VERSION = 'v99';
export const SHELL = [
  'index.html','wars.html','person.html','sgz.html','offline.html','manifest.webmanifest',
  'assets/map/daming-battle.svg','assets/map/hedong-city-night.svg','assets/map/tieling-huishui.svg','assets/map/pujin-east-bank.svg','assets/map/fen-south-flank.svg','assets/map/taiyuan-siege.svg','assets/map/queshu-valley.svg','assets/map/huolu-battle.svg',
  'assets/map/hutuo-bridge.svg','assets/map/huangshui-camp.svg','assets/map/yuanjiang-siege.svg','assets/map/xia-pujin.svg','assets/map/xia-river.svg','assets/map/xia-capital.svg','assets/map/xia-lingzhou.svg','assets/map/xia-wulahai.svg','assets/map/xingguo-battle.svg','assets/map/zichuan-battle.svg','assets/map/yaoshan-battle.svg','assets/map/fangzhou-battle.svg','assets/map/diaoyin-battle.svg','assets/map/xiaowusao-battle.svg','assets/map/dongping-battle.svg','assets/map/jiangning-battle.svg','assets/map/changshe-battle.svg','assets/map/wuhe-battle.svg','assets/map/luoyang-battle.svg','assets/map/shanzhou-battle.svg','assets/map/huai-battle.svg','assets/map/nanyang-battle.svg','assets/map/liangshan-0.svg','assets/map/liangshan-1.svg','assets/map/liangshan-2.svg','assets/map/liangshan-3.svg','assets/mark.svg','assets/icons.svg','assets/map/relief.webp','assets/map/world.webp',
  'assets/app-icons/icon-192.png','assets/app-icons/icon-512.png',
  'assets/app-icons/maskable-512.png','assets/app-icons/apple-touch-180.png',
  'assets/vendor/leaflet/leaflet.css','assets/vendor/leaflet/leaflet.js',
  'assets/vendor/leaflet/images/layers-2x.png','assets/vendor/leaflet/images/layers.png',
  'assets/vendor/leaflet/images/marker-icon-2x.png','assets/vendor/leaflet/images/marker-icon.png','assets/vendor/leaflet/images/marker-shadow.png',
  'src/war-archive.css','src/war-archive.js','src/components/war-links.js','src/utils/wars.js','data/novels/shaosong/wars.js','data/novels/shaosong/archive-maps.js','data/novels/shaosong/archive-situations.js','data/novels/shaosong/archive-battlefields.js','src/styles.css','src/pwa.js','src/pwa-resources.js','src/main.js','data/novels/shaosong/territories.js','data/history/three-kingdoms/territories.js','data/novels/shaosong/overview.js','src/person.js','src/corpus.js',
  'src/components/floating-panel.js','src/components/battle-directory.js','src/components/comparison.js','src/components/detail.js','src/components/references.js',
  'src/map/battlefields.js','src/map/battle.js','src/map/clustering.js','src/map/view.js','src/search/index.js','src/search/view.js',
  'src/timeline/model.js','src/timeline/view.js','src/timeline/stages.js',
  'src/utils/novel.js','data/novels/shaosong/project.json','data/novels/shaosong/northern-expedition.js','src/utils/activities.js','src/utils/administrative.js','src/utils/catalog.js','src/utils/local-places.js',
  'src/utils/dom.js','src/utils/gazetteer.js','src/utils/links.js','src/utils/sgz.js',
  'data/dynasties/periods.json','data/dynasties/polities.json','data/events/three-kingdoms.json',
  'data/geography/modern-places.json','data/literature/three-kingdoms.json',
  'data/people/three-kingdoms.json','data/places/three-kingdoms.json','data/relationships/three-kingdoms.json',
  'data/sources/three-kingdoms.json','data/gazetteer/administrative.json',
  'data/gazetteer/coverage.json','data/gazetteer/mentions.json','data/gazetteer/review.json',
  'data/sgz/coverage.json','data/sgz/audit/reading-progress.json','data/sgz/events.json','data/sgz/manifest.json','data/sgz/profiles.json',
  'data/sgz/profile-evidence.json','data/sgz/relationships.json','data/sgz/section-review.json',
  'data/sgz/corpus/01.json',
];
// SHELL also includes historic public URLs accepted by installed clients.
export const PRECACHE = [
  'index.html','person.html','offline.html','manifest.webmanifest','data/catalog.json',
  'assets/mark.svg','assets/icons.svg','assets/map/world.webp','assets/map/relief.webp',
  'assets/vendor/leaflet/leaflet.css','assets/vendor/leaflet/leaflet.js',
  'src/styles.css','src/design-tokens.css',
  'src/styles/base.css','src/styles/profiles.css','src/styles/corpus.css','src/styles/app-shell.css','src/styles/overview.css','src/styles/battle-base.css','src/styles/world-scenes.css','src/styles/battle-controls.css','src/styles/detail-timeline.css','src/styles/battle-directory.css','src/styles/explorer.css','src/styles/world-layout.css','src/styles/feedback.css','src/components/feedback.js','src/war-archive.css','src/pwa.js','src/pwa-resources.js',
  'src/atlas/entry.js','src/atlas/home.js','src/atlas/resources.js','src/atlas/route.js','src/atlas/search.js',
  'src/utils/dom.js','src/utils/links.js','src/utils/local-places.js','src/utils/date.js','src/utils/activity-place.js','data/novels/shaosong/archive-maps.js',
  'src/search/index.js','src/search/view.js','src/map/view.js','src/map/battle.js',
  'src/map/label-layout.js','src/map/overview-dots.js','src/map/registry.js','src/map/palette.js','src/map/clustering.js','src/timeline/stages.js',
];
const allowlist = new Set([...SHELL,...PRECACHE,'src/components/detail-controller.js','src/components/place-list.js','src/components/event-row.js','src/components/sidebar-resize.js','src/atlas/query.js','src/map/battle-view.js','src/atlas/state.js','src/atlas/world.js','src/utils/novel-format.js','data/atlas/search.json']);
const readerFile=/^data\/atlas\/[a-z0-9-]+\/(?:manifest|context|search-text|index-(?:battles|events|people|places)|(?:events|people|places|volume)-\d+|battle-[a-z0-9-]+)\.json$/;
const volume = /^data\/sgz\/corpus\/(0[1-9]|[1-5][0-9]|6[0-5])\.json$/;

// Canonical navigation keys ignore event/person/volume query strings because
// the same static HTML reads the real query and hash from location.
export function publicCacheKey(requestUrl, scopeUrl) {
  const request = new URL(requestUrl);
  const scope = new URL(scopeUrl);
  if (request.origin !== scope.origin || !request.pathname.startsWith(scope.pathname)) return null;
  let path = request.pathname.slice(scope.pathname.length);
  if (!path) path = 'index.html';
  if (!allowlist.has(path) && !volume.test(path) && !readerFile.test(path)) return null;
  return new URL(path, scope).href;
}

// Cheap HEAD probes detect content changes even when the worker code itself
// didn't change. In particular, volume additions and corrected geography
// need no extra version bump or build step.
export const UPDATE_RESOURCES = ['index.html','data/catalog.json','src/atlas/entry.js'];

export function versionToken(headers) {
  const etag=headers.get('etag');
  if (etag) return 'etag:'+etag;
  const time=headers.get('last-modified');
  if(time) return 'modified:'+time+';size:'+(headers.get('content-length')??'');
  return null;
}
