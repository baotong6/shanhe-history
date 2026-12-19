// Editorial tooling installs complete definitions. The reader installs a
// directory first and fills in geometry only when a map is opened.
export let battlefields = {};
export let warScenes = {};
export let regionalWarSteps = {};
export const battleCampaign = key => battlefields[key]?.campaign ?? (key?.startsWith('xia-') ? '灭夏战争' : null);

export function installBattleDirectory(frames, scenes, steps) {
  battlefields = frames;
  warScenes = scenes;
  regionalWarSteps = steps;
}
