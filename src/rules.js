// すごろくの決まり(描画から独立)
export const GOAL = 50;
export const FORWARD = [4, 13, 23, 34, 44], BACK = [9, 19, 28, 39, 47], REST = [16, 32];
export const kindOf = n => FORWARD.includes(n) ? 'go' : BACK.includes(n) ? 'back' : REST.includes(n) ? 'rest' : null;
export const EFFECT = {
  go:   { move: 2,  text: '２マスすすむ', word: 'しっぽ ぴーん！' },
  back: { move: -1, text: '１マスもどる', word: 'おや？ うしろから おと' },
  rest: { move: 0,  text: '１回やすみ',   word: 'ひなたで うとうと' },
};
export const newGame = humans => ({ turn: 0, winner: -1, p: [0, 1, 2, 3].map(i => ({ pos: 0, rest: false, human: i < humans })) });
// 1手ぶんの結果を返す。効果は、サイコロで止まったマスで1回だけ。
export function play(g, dice) {
  const me = g.p[g.turn], from = me.pos, stop = Math.min(GOAL, from + dice), kind = kindOf(stop);
  me.pos = stop;
  if (stop === GOAL) { g.winner = g.turn; return { from, stop, end: stop, kind: null, win: true }; }
  if (kind === 'rest') me.rest = true;
  if (kind) me.pos += EFFECT[kind].move;
  return { from, stop, end: me.pos, kind, win: false };
}
// 次の番へ。休みの人なら休みを使い切って true を返す。
export function next(g) { g.turn = (g.turn + 1) % 4; const m = g.p[g.turn]; if (m.rest) { m.rest = false; return true; } return false; }
