// 손그림 흉내 정확도 평가: 곡에서 아무 구간이나 뽑아 크기·위치·박자·음 간격을
// 흐트러뜨린 그림으로 검색하고, 정답 곡이 몇 위에 오는지 센다.
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../matcher.js');
const SONGS = require('../songs.js');
const { rng, eventsOf, dotsDrawing, lineDrawing, smoothLineDrawing } = require('./helpers.js');

const TRIALS = 150;
const MAKERS = { 점: dotsDrawing, '선(평평)': lineDrawing, '선(부드럽게)': smoothLineDrawing };
const MIN_TOP3 = { 점: 0.8, '선(평평)': 0.7, '선(부드럽게)': 0.6 };

function evaluate(mode, seed) {
  const r = rng(seed);
  let top1 = 0;
  let top3 = 0;
  for (let t = 0; t < TRIALS; t++) {
    const song = SONGS[Math.floor(r() * SONGS.length)];
    const ev = eventsOf(song.notes);
    const k = Math.min(ev.length, 6 + Math.floor(r() * 7)); // 6~12음
    const i = Math.floor(r() * (ev.length - k + 1));
    const win = ev.slice(i, i + k);
    const drawing = MAKERS[mode](win, {
      pxPerSemi: 4 + r() * 20,
      y0: r() * 300,
      pxPerBeat: 20 + r() * 60,
      x0: r() * 100,
      gamma: 0.8 + r() * 0.4,
      pow: 0.7 + r() * 0.5,
      jitterX: 0.15,
      noiseY: 0.4,
      rand: r,
    });
    const res = M.search(drawing, SONGS);
    const rank = res.findIndex((x) => x.song.id === song.id);
    if (rank === 0) top1++;
    if (rank >= 0 && rank < 3) top3++;
  }
  return { top1: top1 / TRIALS, top3: top3 / TRIALS };
}

for (const mode of Object.keys(MAKERS)) {
  test(`손그림 흉내 정확도 — ${mode}`, () => {
    const t0 = Date.now();
    const { top1, top3 } = evaluate(mode, 12345);
    const ms = (Date.now() - t0) / TRIALS;
    console.log(
      `  [${mode}] 1위 적중 ${(top1 * 100).toFixed(1)}% · 3위 안 ${(top3 * 100).toFixed(1)}% · 검색 1회 평균 ${ms.toFixed(1)}ms (${TRIALS}회)`
    );
    assert.ok(top3 >= MIN_TOP3[mode], `3위 안 적중률 ${top3} < ${MIN_TOP3[mode]}`);
  });
}
