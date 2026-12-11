// Caricamento sprite del Kenney Sports Pack
const KITS = {
  blue:  { key: 'blue',  name: 'Blu',       color: '#419fdd', dark: '#2d74a3' },
  green: { key: 'green', name: 'Verde',     color: '#2ecc71', dark: '#219a55' },
  red:   { key: 'red',   name: 'Arancione', color: '#e86a17', dark: '#a64c12' },
  white: { key: 'white', name: 'Bianco',    color: '#ffffff', dark: '#cbcee9' },
};
const KIT_KEYS = Object.keys(KITS);
const LOOKS = [1, 2, 3, 4, 5]; // varianti di capelli/pelle

const IMG = {};

function loadAssets() {
  const list = [];
  for (const k of KIT_KEYS) {
    for (const l of LOOKS) list.push([`${k}_${l}`, `assets/players/${k}_${l}.png`]);
    list.push([`${k}_arm`, `assets/players/${k}_11.png`]);
  }
  list.push(['gk_yellow', 'assets/players/special_1.png']);
  list.push(['gk_lime', 'assets/players/special_2.png']);
  list.push(['referee', 'assets/players/special_3.png']);
  list.push(['arm_skin', 'assets/players/arm_skin.png']);
  list.push(['ball', 'assets/equipment/ball_soccer1.png']);
  list.push(['ball2', 'assets/equipment/ball_soccer2.png']);
  list.push(['net', 'assets/equipment/goal_net.png']);
  list.push(['flag', 'assets/equipment/flag_green.png']);
  list.push(['flag_chk', 'assets/equipment/flag_checkered.png']);
  list.push(['card_yellow', 'assets/equipment/card_yellow.png']);

  return Promise.all(list.map(([key, src]) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { IMG[key] = im; res(); };
    im.onerror = () => { console.warn('Asset mancante', src); res(); };
    im.src = src;
  })));
}

function playerSpriteSrc(kit, look) { return `assets/players/${kit}_${look}.png`; }
