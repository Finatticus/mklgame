// 機庫：三架可選的戰機與永久強化。名稱為虛構代號，外型取自真實機種的模型。
// nozzles：尾焰位置 [x, y, z, 大小]（模型座標，機頭朝 -Z）
export const PLANES = {
  f22: {
    name: '迅雷', model: 'f22', price: 0, speed: 1, dmg: 1, ground: 1, armor: 0, misMax: 4, misStart: 0, spread: 1,
    desc: '均衡的制空戰機，機砲散布寬、雷射貫穿力強。',
    nozzles: [[-1.6, 0.6, 13.6, 1.1], [1.6, 0.6, 13.6, 1.1]],
  },
  f15: {
    name: '鷹擊', model: 'f15', price: 4000, speed: 1.06, dmg: 0.95, ground: 1, armor: 0, misMax: 6, misStart: 1, spread: 0.85,
    desc: '開場就帶追蹤飛彈，飛彈最高 6 級；機身輕快，機砲較集中。',
    nozzles: [[-1.9, 0.4, 14.2, 1.15], [1.9, 0.4, 14.2, 1.15]],
  },
  a10: {
    name: '鐵砧', model: 'a10', price: 7000, speed: 0.9, dmg: 1, ground: 1.8, armor: 1, misMax: 4, misStart: 0, spread: 1,
    desc: '對地攻擊機：打地面目標傷害 1.8 倍，裝甲可擋一次子彈；速度較慢。',
    nozzles: [[-3.6, 3, 6.5, 0.8], [3.6, 3, 6.5, 0.8]],
  },
};
export const PLANE_ORDER = ['f22', 'f15', 'a10'];

// 永久強化（用戰功購買）
export const UPGRADES = {
  power: { name: '初始火力', max: 3, cost: [800, 1800, 3600], desc: '每次出擊的武器起始等級 +1' },
  bombs: { name: '炸彈攜帶', max: 2, cost: [1200, 3000], desc: '起始炸彈 +1' },
  lives: { name: '備用機', max: 1, cost: [6000], desc: '起始備用機 +1' },
  magnet: { name: '道具回收', max: 2, cost: [900, 2200], desc: '靠近道具時自動吸過來' },
};
