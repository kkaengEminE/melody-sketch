const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../matcher.js');
const SONGS = require('../songs.js');
const { eventsOf, dotsDrawing, lineDrawing } = require('./helpers.js');

const byId = (id) => SONGS.find((s) => s.id === id);

// ── 음 이름 읽기 ─────────────────────────────────────────
test('음 이름을 MIDI 번호로 바꾼다', () => {
  assert.equal(M.noteNameToMidi('C4'), 60);
  assert.equal(M.noteNameToMidi('A4'), 69);
  assert.equal(M.noteNameToMidi('C#4'), 61);
  assert.equal(M.noteNameToMidi('Bb3'), 58);
  assert.equal(M.noteNameToMidi('Eb5'), 75);
});

test('음표 문자열을 읽는다 (마디선 무시, 쉼표, 길이)', () => {
  assert.deepEqual(M.parseNotes('C4 D4/2 | r/.5 E4/1.5'), [
    { midi: 60, dur: 1 },
    { midi: 62, dur: 2 },
    { rest: true, dur: 0.5 },
    { midi: 64, dur: 1.5 },
  ]);
});

test('읽을 수 없는 음표는 그 음표를 알려 주며 실패한다', () => {
  assert.throws(() => M.parseNotes('C4 H4'), /H4/);
  assert.throws(() => M.parseNotes('C4/0'), /C4\/0/);
});

test('쉼표는 앞 음을 늘리고, 음마다 시작 시점을 계산한다', () => {
  assert.deepEqual(M.toNoteEvents(M.parseNotes('C4 r D4/2')), [
    { midi: 60, start: 0, dur: 2 },
    { midi: 62, start: 2, dur: 2 },
  ]);
});

test('파슨스 코드: 첫 음 *, 오르면 U, 내리면 D, 같으면 R', () => {
  assert.equal(M.parsons([60, 60, 67, 67, 69, 69, 67]), '*RURURD');
});

test('곡 데이터의 장르 태그를 처음 나온 순서대로 중복 없이 모은다', () => {
  assert.deepEqual(M.collectTags([{ tags: ['a', 'b'] }, { tags: ['b', 'c'] }]), ['a', 'b', 'c']);
});

// ── 곡 데이터 ────────────────────────────────────────────
test('곡 데이터는 모두 읽히고, id가 겹치지 않고, 제목·태그·8음 이상을 가진다', () => {
  assert.ok(SONGS.length >= 20);
  const ids = new Set();
  for (const s of SONGS) {
    assert.ok(s.id && !ids.has(s.id), `id 중복/누락: ${s.id}`);
    ids.add(s.id);
    assert.ok(s.title, `${s.id} 제목 없음`);
    assert.ok(Array.isArray(s.tags) && s.tags.length > 0, `${s.id} 태그 없음`);
    const ev = eventsOf(s.notes);
    assert.ok(ev.length >= 8, `${s.id} 음이 ${ev.length}개뿐`);
  }
});

// ── 검색 ────────────────────────────────────────────────
const TWINKLE_HEAD = eventsOf('C4 C4 G4 G4 A4 A4 G4/2');
const ODE_HEAD = eventsOf('E4 E4 F4 G4 G4 F4 E4 D4');

test('점으로 반짝반짝 작은별 첫 마디를 찍으면 1위로 찾는다', () => {
  const res = M.search(dotsDrawing(TWINKLE_HEAD), SONGS);
  assert.equal(res[0].song.id, 'twinkle');
});

test('크기·위치가 달라도 같은 그림으로 본다', () => {
  const res = M.search(dotsDrawing(TWINKLE_HEAD, { pxPerSemi: 31, y0: 500, pxPerBeat: 90, x0: 400 }), SONGS);
  assert.equal(res[0].song.id, 'twinkle');
});

test('앞은 느리게 뒤는 급하게 찍어도 찾는다', () => {
  const res = M.search(dotsDrawing(TWINKLE_HEAD, { gamma: 0.7 }), SONGS);
  assert.equal(res[0].song.id, 'twinkle');
});

test('선으로 환희의 송가 첫 부분을 그으면 1위로 찾는다', () => {
  const res = M.search(lineDrawing(ODE_HEAD), SONGS);
  assert.equal(res[0].song.id, 'ode_to_joy');
});

test('곡 중간 부분만 그려도 찾는다', () => {
  const mid = eventsOf('D4 D4 E4 C4 D4 E4/.5 F4/.5 E4 C4 D4 E4/.5 F4/.5 E4 D4');
  const res = M.search(dotsDrawing(mid), SONGS);
  assert.equal(res[0].song.id, 'ode_to_joy');
  assert.ok(res[0].startNote > 0, '곡 첫머리가 아닌 구간이어야 함');
});

test('점 찍기는 같은 음 반복(땡땡)과 길게 끄는 음을 구분한다', () => {
  // 두 곡은 높이 곡선이 똑같고, 음을 치는 박자만 다르다.
  const songs = [
    { id: 'long', title: '길게', tags: ['x'], notes: 'C4/2 G4 G4 A4/2 G4 C4/4' },
    { id: 'rep', title: '반복', tags: ['x'], notes: 'C4 C4 G4 G4 A4 A4 G4 C4/4' },
  ];
  const q = eventsOf('C4 C4 G4 G4 A4 A4 G4');
  const res = M.search(dotsDrawing(q), songs);
  assert.equal(res[0].song.id, 'rep');
  assert.ok(res[0].distance < res[1].distance);
});

test('장르를 고르면 그 장르 곡만 나온다', () => {
  const res = M.search(dotsDrawing(TWINKLE_HEAD), SONGS, { tags: ['클래식'] });
  assert.ok(res.length > 0);
  for (const r of res) assert.ok(r.song.tags.includes('클래식'), r.song.id);
});

test('결과는 곡마다 하나씩, 겹쳐 보기용 선은 그림 범위 안에 음 개수만큼', () => {
  const drawing = dotsDrawing(TWINKLE_HEAD);
  const res = M.search(drawing, SONGS);
  const ids = res.map((r) => r.song.id);
  assert.equal(new Set(ids).size, ids.length);
  const top = res[0];
  const xs = drawing.dots.map((d) => d.x);
  assert.equal(top.overlay.length, top.endNote - top.startNote);
  for (const seg of top.overlay) {
    assert.ok(seg.x1 >= Math.min(...xs) - 1e-6);
    assert.ok(seg.x2 > seg.x1);
    assert.ok(Number.isFinite(seg.y));
  }
  assert.equal(top.parsons, '*RURURD');
});

test('너무 적게 그리면 빈 결과를 돌려준다', () => {
  assert.deepEqual(M.search({ strokes: [], dots: [] }, SONGS), []);
  assert.deepEqual(M.search({ strokes: [], dots: [{ x: 0, y: 0 }, { x: 10, y: 5 }] }, SONGS), []);
});

test('그림 요약: 점 개수와 윤곽 코드를 알려 준다', () => {
  const info = M.describeDrawing(dotsDrawing(TWINKLE_HEAD));
  assert.equal(info.dotCount, 7);
  assert.equal(info.contour, '*RURURD');
});
