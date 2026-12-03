// 그림 → 높이 데이터 변환, 곡 구간과 비교(DTW).
// 브라우저에서는 window.Matcher, Node(시험)에서는 require('./matcher.js')로 쓴다.
//
// 비교 방식은 그림 종류에 따라 둘로 나뉜다.
//  - 점만 찍은 그림: 점 하나 = 음 하나. 음 순서대로 높이·간격을 맞춰 본다(음 단위 정렬).
//    점이 곡보다 하나 많거나 적으면 벌점을 준다.
//  - 선이 들어간 그림: 시간에 따른 높이 곡선으로 바꿔 곡 구간 곡선과 DTW로 비교한다.
//    곡 쪽은 "계단 모양"과 "음 가운데를 이은 부드러운 모양" 중 가까운 쪽을 쓴다.
// 두 경우 모두 높이는 그림 안에서의 상대값(평균 0, 퍼짐 1)으로 맞춰, 크게/작게·위/아래 어디에
// 그렸든 같게 본다.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Matcher = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SETTINGS = {
    // 점 찍기(음 단위 비교)
    minDots: 3,
    dotWindowSlack: 2, // 점이 n개면 곡에서 n±2음 길이 구간과 비교
    noteDurWeight: 0.3, // 점 간격(박자)을 얼마나 따질지
    noteGapPenalty: 0.6, // 점이 곡보다 많거나 적을 때 벌점
    // 선 긋기(곡선 비교)
    samples: 40, // 곡선을 몇 점으로 나눠 비교할지
    band: 0.2, // DTW가 시간을 늘이고 줄일 수 있는 폭 (전체 길이 대비)
    lineWindowSizes: [4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20, 24], // 선은 음 개수를 모르니 여러 길이로
    limit: 10,
  };

  // ── 음표 읽기 ─────────────────────────────────────────
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function noteNameToMidi(name) {
    const m = /^([A-G])([#b]*)(-?\d+)$/.exec(name);
    if (!m) throw new Error(`음 이름을 읽을 수 없어요: ${name}`);
    let v = STEP[m[1]];
    for (const c of m[2]) v += c === '#' ? 1 : -1;
    return (parseInt(m[3], 10) + 1) * 12 + v;
  }

  function parseNotes(str) {
    const out = [];
    for (const tok of String(str).trim().split(/\s+/)) {
      if (tok === '' || tok === '|') continue;
      const [p, d] = tok.split('/');
      const dur = d === undefined ? 1 : Number(d);
      if (!(dur > 0)) throw new Error(`음 길이를 읽을 수 없어요: ${tok}`);
      if (p === 'r') out.push({ rest: true, dur });
      else {
        try {
          out.push({ midi: noteNameToMidi(p), dur });
        } catch (e) {
          throw new Error(`음표를 읽을 수 없어요: ${tok}`);
        }
      }
    }
    return out;
  }

  // 쉼표는 앞 음을 늘린 것으로 본다 (윤곽에는 쉼표가 없다)
  function toNoteEvents(parsed) {
    const out = [];
    let t = 0;
    for (const n of parsed) {
      if (n.rest) {
        if (out.length) out[out.length - 1].dur += n.dur;
      } else {
        out.push({ midi: n.midi, start: t, dur: n.dur });
      }
      t += n.dur;
    }
    return out;
  }

  const eventCache = new WeakMap();
  function songEvents(song) {
    let ev = eventCache.get(song);
    if (!ev) {
      ev = toNoteEvents(parseNotes(song.notes));
      eventCache.set(song, ev);
    }
    return ev;
  }

  function parsons(values, threshold = 0) {
    if (!values.length) return '';
    let s = '*';
    for (let i = 1; i < values.length; i++) {
      const d = values[i] - values[i - 1];
      s += d > threshold ? 'U' : d < -threshold ? 'D' : 'R';
    }
    return s;
  }

  function collectTags(songs) {
    const seen = [];
    for (const s of songs) for (const t of s.tags || []) if (!seen.includes(t)) seen.push(t);
    return seen;
  }

  // ── 작은 도우미 ───────────────────────────────────────
  function median(arr) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const h = s.length >> 1;
    return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
  }

  function zNorm(arr) {
    const n = arr.length;
    let mean = 0;
    for (let i = 0; i < n; i++) mean += arr[i];
    mean /= n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (arr[i] - mean) ** 2;
    const std = Math.sqrt(v / n);
    const z = new Float64Array(n);
    if (std > 1e-9) for (let i = 0; i < n; i++) z[i] = (arr[i] - mean) / std;
    return { z, mean, std: std > 1e-9 ? std : 0 };
  }

  // 간격(박자) 특징: 보통 간격 대비 몇 배인지(로그). 마지막 음은 길이를 알 수 없으니 0.
  function durFeature(durs) {
    const med = median(durs.slice(0, -1)) || 1;
    const out = new Float64Array(durs.length);
    for (let i = 0; i < durs.length - 1; i++) {
      out[i] = Math.max(-1.5, Math.min(1.5, Math.log(durs[i] / med)));
    }
    return out;
  }

  function interp(pts, x) {
    if (x <= pts[0].x) return pts[0].y;
    const last = pts[pts.length - 1];
    if (x >= last.x) return last.y;
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].x <= x) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    return b.x === a.x ? b.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }

  const isPt = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  // ── 그림 읽기 ────────────────────────────────────────
  // drawing = { strokes: [[{x,y},...],...], dots: [{x,y},...] }
  // x는 시간 방향(오른쪽으로 갈수록 나중), y는 높이(클수록 높은 음).
  function collectItems(drawing) {
    const items = [];
    for (const s of (drawing && drawing.strokes) || []) {
      const pts = s.filter(isPt).slice().sort((a, b) => a.x - b.x);
      if (!pts.length) continue;
      if (pts[pts.length - 1].x - pts[0].x <= 0) {
        // 가로로 움직이지 않은 선(톡 찍기)은 점으로 본다
        items.push({ kind: 'dot', start: pts[0].x, end: pts[0].x, y: pts.reduce((a, p) => a + p.y, 0) / pts.length });
      } else {
        items.push({ kind: 'line', start: pts[0].x, end: pts[pts.length - 1].x, pts });
      }
    }
    for (const d of (drawing && drawing.dots) || []) {
      if (isPt(d)) items.push({ kind: 'dot', start: d.x, end: d.x, y: d.y });
    }
    items.sort((a, b) => a.start - b.start);
    // 점은 다음 점(또는 선)이 나올 때까지 이어지는 음. 마지막 점은 보통 간격만큼.
    const gaps = [];
    for (let i = 0; i < items.length - 1; i++) {
      if (items[i].kind === 'dot') {
        const g = items[i + 1].start - items[i].start;
        if (g > 0) gaps.push(g);
      }
    }
    const typical = median(gaps);
    items.forEach((it, i) => {
      if (it.kind === 'dot') it.end = i + 1 < items.length ? items[i + 1].start : it.start + typical;
    });
    return items;
  }

  function buildQuery(drawing) {
    const items = collectItems(drawing);
    if (!items.length) return null;
    const dots = items.filter((i) => i.kind === 'dot');
    const xStart = items[0].start;
    const xEnd = Math.max(...items.map((i) => i.end));
    if (!(xEnd > xStart)) return null;

    if (dots.length === items.length) {
      if (dots.length < SETTINGS.minDots) return null;
      const pz = zNorm(Float64Array.from(dots, (d) => d.y));
      return {
        mode: 'notes',
        n: dots.length,
        p: pz.z,
        d: durFeature(dots.map((d) => d.end - d.start)),
        mean: pz.mean,
        std: pz.std,
        xStart,
        xEnd,
      };
    }

    const Q = SETTINGS.samples;
    const span = xEnd - xStart;
    const pitch = new Float64Array(Q);
    let p = 0;
    for (let k = 0; k < Q; k++) {
      const x = xStart + ((k + 0.5) / Q) * span;
      while (p + 1 < items.length && items[p + 1].start <= x) p++;
      const it = items[p];
      pitch[k] = it.kind === 'dot' ? it.y : interp(it.pts, Math.min(x, it.end));
    }
    const pz = zNorm(pitch);
    return { mode: 'curve', p: pz.z, mean: pz.mean, std: pz.std, xStart, xEnd };
  }

  // ── 점 찍기: 음 단위 정렬 ─────────────────────────────
  let rowA = new Float64Array(0);
  let rowB = new Float64Array(0);
  function rows(n) {
    if (rowA.length < n + 1) {
      rowA = new Float64Array(n + 1);
      rowB = new Float64Array(n + 1);
    }
    return [rowA, rowB];
  }

  function noteAlign(qp, qd, sp, sd) {
    const n = qp.length;
    const m = sp.length;
    const w = SETTINGS.noteDurWeight;
    const gap = SETTINGS.noteGapPenalty;
    let [prev, cur] = rows(m);
    prev.fill(Infinity, 0, m + 1);
    prev[0] = 0;
    for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + gap; // 곡 음을 건너뜀
    for (let i = 1; i <= n; i++) {
      cur[0] = prev[0] + gap; // 점을 건너뜀
      for (let j = 1; j <= m; j++) {
        const d = (qp[i - 1] - sp[j - 1]) ** 2 + w * (qd[i - 1] - sd[j - 1]) ** 2;
        cur[j] = Math.min(prev[j - 1] + d, prev[j] + gap, cur[j - 1] + gap);
      }
      const t = prev;
      prev = cur;
      cur = t;
    }
    return prev[m] / Math.max(n, m);
  }

  function matchNotes(q, ev) {
    let best = null;
    for (let k = q.n - SETTINGS.dotWindowSlack; k <= q.n + SETTINGS.dotWindowSlack; k++) {
      if (k < 2 || k > ev.length) continue;
      for (let i = 0; i + k <= ev.length; i++) {
        const seg = ev.slice(i, i + k);
        const sz = zNorm(Float64Array.from(seg, (e) => e.midi));
        const distance = noteAlign(q.p, q.d, sz.z, durFeature(seg.map((e) => e.dur)));
        if (!best || distance < best.distance) {
          const t0 = seg[0].start;
          const last = seg[k - 1];
          const t1 = last.start + Math.min(last.dur, median(seg.map((e) => e.dur)));
          best = { distance, i, k, t0, t1, mean: sz.mean, std: sz.std };
        }
      }
    }
    return best;
  }

  // ── 선 긋기: 곡선 DTW ────────────────────────────────
  // 곡의 i번째 음부터 k개 음을 계단 모양 곡선으로
  function stepSeries(ev, i, k, Q) {
    const t0 = ev[i].start;
    const last = ev[i + k - 1];
    const t1 = last.start + last.dur;
    const out = new Float64Array(Q);
    let p = i;
    for (let j = 0; j < Q; j++) {
      const t = t0 + ((j + 0.5) / Q) * (t1 - t0);
      while (p + 1 < i + k && ev[p + 1].start <= t) p++;
      out[j] = ev[p].midi;
    }
    return { pitch: out, t0, t1 };
  }

  // 음 가운데끼리 곧게 이은 곡선 (첫 음 가운데 ~ 마지막 음 가운데)
  function smoothSeries(ev, i, k, Q) {
    const c = (e) => e.start + e.dur / 2;
    const t0 = c(ev[i]);
    const t1 = c(ev[i + k - 1]);
    const out = new Float64Array(Q);
    let p = i;
    for (let j = 0; j < Q; j++) {
      const t = t0 + ((j + 0.5) / Q) * (t1 - t0);
      while (p + 1 < i + k - 1 && c(ev[p + 1]) <= t) p++;
      const a = ev[p];
      const b = ev[Math.min(p + 1, i + k - 1)];
      const u = c(b) > c(a) ? Math.max(0, Math.min(1, (t - c(a)) / (c(b) - c(a)))) : 0;
      out[j] = a.midi + (b.midi - a.midi) * u;
    }
    return { pitch: out, t0, t1 };
  }

  function dtw(a, b, band) {
    const n = a.length;
    let [prev, cur] = rows(n);
    prev.fill(Infinity, 0, n + 1);
    prev[0] = 0;
    for (let i = 1; i <= n; i++) {
      cur.fill(Infinity, 0, n + 1);
      const lo = Math.max(1, i - band);
      const hi = Math.min(n, i + band);
      for (let j = lo; j <= hi; j++) {
        cur[j] = (a[i - 1] - b[j - 1]) ** 2 + Math.min(prev[j], cur[j - 1], prev[j - 1]);
      }
      const t = prev;
      prev = cur;
      cur = t;
    }
    return prev[n] / n;
  }

  function matchCurve(q, ev) {
    const Q = SETTINGS.samples;
    const band = Math.max(2, Math.round(Q * SETTINGS.band));
    let best = null;
    for (const k of SETTINGS.lineWindowSizes) {
      if (k > ev.length) continue;
      for (let i = 0; i + k <= ev.length; i++) {
        for (const make of [stepSeries, smoothSeries]) {
          const w = make(ev, i, k, Q);
          const wz = zNorm(w.pitch);
          const distance = dtw(q.p, wz.z, band);
          if (!best || distance < best.distance) {
            best = { distance, i, k, t0: w.t0, t1: w.t1, mean: wz.mean, std: wz.std };
          }
        }
      }
    }
    return best;
  }

  function makeResult(song, ev, best, q) {
    const { i, k, t0, t1, distance } = best;
    const seg = ev.slice(i, i + k);
    const qSpan = q.xEnd - q.xStart;
    const qStd = q.std || 1;
    const toX = (t) => q.xStart + ((Math.max(t0, Math.min(t, t1)) - t0) / (t1 - t0)) * qSpan;
    const overlay = seg.map((e) => ({
      x1: toX(e.start),
      x2: toX(e.start + e.dur),
      y: best.std > 0 ? q.mean + ((e.midi - best.mean) / best.std) * qStd : q.mean,
    }));
    return {
      song,
      distance,
      similarity: Math.round(100 * Math.exp(-distance)),
      startNote: i,
      endNote: i + k,
      startTime: seg[0].start,
      endTime: seg[k - 1].start + seg[k - 1].dur,
      notes: seg,
      parsons: parsons(seg.map((e) => e.midi)),
      overlay,
    };
  }

  // ── 검색 ────────────────────────────────────────────
  // opts: { tags: ['클래식'] (비우면 전체), limit: 10 }
  function search(drawing, songs, opts = {}) {
    const q = buildQuery(drawing);
    if (!q) return [];
    const tags = opts.tags && opts.tags.length ? opts.tags : null;
    const results = [];
    for (const song of songs) {
      if (tags && !(song.tags || []).some((t) => tags.includes(t))) continue;
      const ev = songEvents(song);
      const best = q.mode === 'notes' ? matchNotes(q, ev) : matchCurve(q, ev);
      if (best) results.push(makeResult(song, ev, best, q));
    }
    results.sort((a, b) => a.distance - b.distance);
    return results.slice(0, opts.limit || SETTINGS.limit);
  }

  // 그림 요약 (화면 표시용): 점 개수, 선 개수, 윤곽 코드
  function describeDrawing(drawing) {
    const items = collectItems(drawing);
    const dots = items.filter((i) => i.kind === 'dot');
    const lineCount = items.length - dots.length;
    let contour = '';
    if (items.length && !lineCount) {
      const ys = dots.map((d) => d.y);
      contour = parsons(ys, (Math.max(...ys) - Math.min(...ys)) * 0.04);
    } else if (items.length) {
      const q = buildQuery(drawing);
      if (q) contour = parsons(Array.from(q.p), 0.25).replace(/(.)\1+/g, '$1');
    }
    return { dotCount: dots.length, lineCount, contour };
  }

  return {
    SETTINGS,
    noteNameToMidi,
    parseNotes,
    toNoteEvents,
    songEvents,
    parsons,
    collectTags,
    search,
    describeDrawing,
  };
});
