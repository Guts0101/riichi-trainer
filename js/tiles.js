/* tiles.js — 麻将牌的解析与渲染 */

const HONOR_CHARS = { 1: '东', 2: '南', 3: '西', 4: '北', 5: '白', 6: '發', 7: '中' };
const SUIT_LABEL = { m: '萬', p: '筒', s: '索' };
const SUIT_NAME = { m: '万', p: '筒', s: '索', z: '字' };

/**
 * 把紧凑写法解析成单牌数组。
 * 例: "123m456p11s1z" -> ['1m','2m','3m','4p','5p','6p','1s','1s','1z']
 * 也接受空格分隔: "123m 456p"
 */
function parseHand(str) {
  const tiles = [];
  const groups = str.replace(/\s+/g, '').match(/(\d+)([mpsz])/g) || [];
  for (const g of groups) {
    const suit = g[g.length - 1];
    const nums = g.slice(0, -1);
    for (const n of nums) tiles.push(n + suit);
  }
  return tiles;
}

/** 排序用的权重 */
function tileOrder(t) {
  const suitRank = { m: 0, p: 1, s: 2, z: 3 };
  let n = parseInt(t[0], 10);
  if (n === 0) n = 5.5; // 赤5 排在5之后
  return suitRank[t[1]] * 100 + n;
}

function sortHand(tiles) {
  return [...tiles].sort((a, b) => tileOrder(a) - tileOrder(b));
}

/** 渲染单张牌为 HTML 字符串 */
function renderTile(tile, opts = {}) {
  const num = tile[0];
  const suit = tile[1];
  const cls = ['tile', `tile-${suit}`];
  if (opts.selectable) cls.push('tile-selectable');
  if (opts.highlight) cls.push('tile-highlight');
  if (num === '0') cls.push('tile-red');

  if (suit === 'z') {
    return `<span class="${cls.join(' ')} tile-honor" data-tile="${tile}">` +
      `<span class="honor">${HONOR_CHARS[num] || '?'}</span></span>`;
  }
  const display = num === '0' ? '5' : num;
  return `<span class="${cls.join(' ')}" data-tile="${tile}">` +
    `<span class="num">${display}</span>` +
    `<span class="suit">${SUIT_LABEL[suit]}</span></span>`;
}

/** 渲染一手牌 */
function renderHand(tiles, opts = {}) {
  const list = opts.sort === false ? tiles : sortHand(tiles);
  return `<div class="hand">${list.map(t => renderTile(t, opts)).join('')}</div>`;
}

/** 牌的中文名，用于解析文本 */
function tileName(tile) {
  const num = tile[0];
  const suit = tile[1];
  if (suit === 'z') return HONOR_CHARS[num];
  const n = num === '0' ? '赤5' : num;
  return n + SUIT_NAME[suit];
}

window.Tiles = { parseHand, renderTile, renderHand, sortHand, tileName, tileOrder };
