// 시험용 도우미: 곡 데이터를 "사람이 대충 그린 그림"처럼 바꿔 준다.
const M = require('../matcher.js');

// 같은 결과가 매번 나오도록 씨앗값을 받는 난수 (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function eventsOf(notesStr) {
  return M.toNoteEvents(M.parseNotes(notesStr));
}

// 박(시간) → 가로 위치(px). gamma로 앞뒤 빠르기를 고르지 않게 휜다.
function makeTimeMap(events, { pxPerBeat = 40, x0 = 30, gamma = 1 } = {}) {
  const t0 = events[0].start;
  const last = events[events.length - 1];
  const total = last.start + last.dur - t0;
  return (t) => x0 + Math.pow((t - t0) / total, gamma) * total * pxPerBeat;
}

// 음높이 → 세로 위치(위로 갈수록 큼). pow로 음 간격을 과장/축소한다.
function makePitchMap(events, { pxPerSemi = 10, y0 = 100, pow = 1 } = {}) {
  const mean = events.reduce((s, e) => s + e.midi, 0) / events.length;
  return (midi) => {
    const d = midi - mean;
    return y0 + Math.sign(d) * Math.pow(Math.abs(d), pow) * pxPerSemi;
  };
}

function dotsDrawing(events, opt = {}) {
  const { pxPerSemi = 10, pxPerBeat = 40, jitterX = 0, noiseY = 0, rand = Math.random } = opt;
  const tx = makeTimeMap(events, opt);
  const py = makePitchMap(events, opt);
  const dots = events.map((e) => ({
    x: tx(e.start) + (rand() - 0.5) * 2 * jitterX * e.dur * pxPerBeat,
    y: py(e.midi) + (rand() - 0.5) * 2 * noiseY * pxPerSemi,
  }));
  return { strokes: [], dots };
}

// 음마다 평평하게 그은 뒤 다음 음으로 이어 가는 한 줄
function lineDrawing(events, opt = {}) {
  const { pxPerSemi = 10, noiseY = 0, rand = Math.random, step = 4 } = opt;
  const tx = makeTimeMap(events, opt);
  const py = makePitchMap(events, opt);
  const pts = [];
  for (const e of events) {
    const y = py(e.midi) + (rand() - 0.5) * 2 * noiseY * pxPerSemi;
    const xa = tx(e.start);
    const xb = tx(e.start + e.dur * 0.85);
    for (let x = xa; x < xb; x += step) pts.push({ x, y });
    pts.push({ x: xb, y });
  }
  return { strokes: [pts], dots: [] };
}

// 음의 가운데를 이어 부드럽게 그은 한 줄 (평평한 구간 없음)
function smoothLineDrawing(events, opt = {}) {
  const { pxPerSemi = 10, noiseY = 0, rand = Math.random, step = 4 } = opt;
  const tx = makeTimeMap(events, opt);
  const py = makePitchMap(events, opt);
  const anchors = events.map((e) => ({
    x: tx(e.start + e.dur / 2),
    y: py(e.midi) + (rand() - 0.5) * 2 * noiseY * pxPerSemi,
  }));
  const pts = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    for (let x = a.x; x < b.x; x += step) {
      const u = (x - a.x) / (b.x - a.x);
      pts.push({ x, y: a.y + (b.y - a.y) * u });
    }
  }
  pts.push(anchors[anchors.length - 1]);
  return { strokes: [pts], dots: [] };
}

module.exports = { rng, eventsOf, dotsDrawing, lineDrawing, smoothLineDrawing };
