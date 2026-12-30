/** Everything you can wear. Prices are in seeds, earned by playing. */
const c = (id, name, price = 0, extra) => ({ id, name, price, ...extra });
export const CATALOG = {
  fur: [c('marigold', 'Marigold', 0, { a: 0xffa31a, b: 0xffe2a8, d: 0xe0641a }), c('lagoon', 'Lagoon', 0, { a: 0x18b8c9, b: 0xc8fbe8, d: 0x0b6f9c }), c('plum', 'Plum', 0, { a: 0x9b4fd8, b: 0xf0ccff, d: 0x5b2a9e }), c('lime', 'Lime', 0, { a: 0x86d42c, b: 0xf0ffc0, d: 0x3c8f2a }), c('coral', 'Coral', 0, { a: 0xff5f6d, b: 0xffd9cf, d: 0xb82a55 }), c('coconut', 'Coconut', 60, { a: 0x8a5a3a, b: 0xfff3dd, d: 0x4e2f1f }), c('storm', 'Storm', 90, { a: 0x5a6b8c, b: 0xdfe8f5, d: 0x2c3650 }), c('peacock', 'Peacock', 160, { a: 0x1467d8, b: 0x6dffd0, d: 0x6a1fb0 }), c('gilded', 'Gilded', 400, { a: 0xffc62e, b: 0xfff6c9, d: 0xb87412, gloss: 0.9 }), c('glowbug', 'Glowbug', 500, { a: 0x1c2b3a, b: 0x7dff9c, d: 0x3cff8a, em: 0.5 })],
  pattern: [c('plain', 'Plain'), c('spots', 'Spots', 40), c('stripes', 'Stripes', 40), c('mask', 'Mask', 60), c('socks', 'Socks', 60)],
  hat: [c('none', 'No hat'), c('leafcap', 'Leaf cap'), c('acorn', 'Acorn', 50), c('flowers', 'Flower crown', 80), c('explorer', 'Explorer', 120), c('mushroom', 'Toadstool', 140), c('goggles', 'Goggles', 160), c('snail', 'Snail friend', 220), c('chief', 'Feather crest', 260), c('crystal', 'Crystal crown', 380), c('idol', 'Golden idol', 600)],
  face: [c('none', 'Bare face'), c('blush', 'Rosy cheeks'), c('paint', 'War paint', 50), c('shades', 'Shades', 110), c('monocle', 'Monocle', 130), c('moustache', 'Moustache', 90)],
  neck: [c('none', 'Nothing'), c('scarf', 'Scarf', 40), c('bandana', 'Bandana'), c('beads', 'Beads', 70), c('cape', 'Leaf cape', 200), c('satchel', 'Satchel', 100)],
};
export const DEFAULT_LOOK = { fur: 'marigold', pattern: 'plain', hat: 'leafcap', face: 'none', neck: 'none' };
export const find = (slot, id) => CATALOG[slot].find((i) => i.id === id) || CATALOG[slot][0];
export const cleanLook = (l) => Object.fromEntries(Object.keys(CATALOG).map((k) => [k, find(k, l?.[k]).id]));
