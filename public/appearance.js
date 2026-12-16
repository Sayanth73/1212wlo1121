// Public, versioned appearance values. This module is shared with the server.
// A person's look must never encode a role, team or private target.
export const APPEARANCE_VERSION = 1;
export const APPEARANCE_OPTIONS = Object.freeze({
  coat: Object.freeze(['#a85643','#4e8785','#b98841','#5b70a0','#a45d81','#6b8b4d','#a05b4a','#4e9691','#bd7c48','#6e72a4','#9f784e','#568b70','#ac6779','#738b9b','#c59751','#755b93','#8a8c57','#a97158','#5e8788','#997663']),
  skin: Object.freeze(['#e9b78f','#d8a278','#e8c096','#b68569','#f0c5a6','#c9916f','#d2a07c','#9e6a55','#f0be93','#b77f60','#d6aa89','#e4b795','#ae765c','#e7c1a1','#c48e68','#c69879','#eac2a2','#ab765b','#d2a381','#e0b38c']),
  hair: Object.freeze(['#56382e','#2e3334','#87512e','#2b2835','#60403a','#392e2a','#422a2a','#262d34','#6d4733','#383044','#5c4030','#353b34','#3e282b','#3f3f47','#76512f','#312c3a','#5a4731','#302d32','#3c4140','#67463b']),
  scarf: Object.freeze(['#a43c20','#224b60','#c17525','#35467a','#ae3966','#365745']),
});
const DEFAULTS = Object.freeze({ version: APPEARANCE_VERSION, coat:'#a85643',skin:'#e9b78f',hair:'#56382e',style:0,accessory:0,scarf:'#a43c20' });
export const DEFAULT_APPEARANCE = DEFAULTS;

export function normalizeAppearance(raw) {
  if (raw == null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== APPEARANCE_VERSION) return null;
  const result = { version: APPEARANCE_VERSION };
  for (const name of ['coat','skin','hair','scarf']) {
    const value = raw[name] ?? DEFAULTS[name];
    if (typeof value !== 'string' || !APPEARANCE_OPTIONS[name].includes(value.toLowerCase())) return null;
    result[name] = value.toLowerCase();
  }
  for (const [name,max] of [['style',6],['accessory',3]]) {
    const value=raw[name] ?? DEFAULTS[name];
    if (!Number.isInteger(value) || value<0 || value>max) return null;
    result[name]=value;
  }
  // Optional in version 1 so existing saved characters keep their exact look.
  if (raw.build !== undefined) {
    if (!Number.isInteger(raw.build) || raw.build < 0 || raw.build > 3) return null;
    result.build = raw.build;
  }
  return result;
}

export function getLook(seat, appearance) {
  const choice=normalizeAppearance(appearance);
  if (choice) return { ...choice };
  const i=Math.max(0,Math.trunc(Number(seat)||0))%20;
  return {
    version: APPEARANCE_VERSION,
    coat: APPEARANCE_OPTIONS.coat[i],
    skin: APPEARANCE_OPTIONS.skin[i],
    hair: APPEARANCE_OPTIONS.hair[i],
    scarf: APPEARANCE_OPTIONS.scarf[i%6],
    style:i%7,
    accessory:[0,3,7].includes(i)?1:[2,10].includes(i)?2:[4,12].includes(i)?3:0,
  };
}
