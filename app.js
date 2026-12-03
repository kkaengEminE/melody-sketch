// 그림판, 소리, 검색 결과 화면.
(function () {
  'use strict';

  const CONFIG = {
    lowMidi: 60, // 그림판 맨 아래 = 가운데 도(C4)
    highMidi: 84, // 그림판 맨 위 = 두 옥타브 위 도(C6)
    pxPerSec: 150, // [내 그림 듣기]에서 가로 150px = 1초
    guides: [
      { at: 0.25, label: '고' },
      { at: 0.5, label: '중' },
      { at: 0.75, label: '저' },
    ],
    maxWidth: 960,
  };

  const $ = (id) => document.getElementById(id);
  const canvas = $('pad');
  const g = canvas.getContext('2d');
  canvas.width = Math.min(CONFIG.maxWidth, Math.max(320, document.body.clientWidth));
  const W = canvas.width;
  const H = canvas.height;

  const state = { mode: 'line', strokes: [], dots: [], current: null, overlay: null };

  // ── 소리 ─────────────────────────────────────────────
  let ctx = null;
  const sounding = new Set();
  let live = null;

  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const yToMidi = (y) => Math.round(CONFIG.lowMidi + ((H - y) / H) * (CONFIG.highMidi - CONFIG.lowMidi));

  function voice() {
    const a = audio();
    const o = a.createOscillator();
    const gain = a.createGain();
    o.type = 'triangle';
    o.connect(gain).connect(a.destination);
    sounding.add(o);
    o.onended = () => sounding.delete(o);
    return { a, o, gain };
  }

  function playNote(midi, when, dur) {
    const { a, o, gain } = voice();
    const t = a.currentTime + when;
    o.frequency.setValueAtTime(freq(midi), t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.25, t + 0.01);
    gain.gain.setValueAtTime(0.25, t + Math.max(0.02, dur - 0.05));
    gain.gain.linearRampToValueAtTime(0, t + dur);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // 선 하나를 정해진 시각부터 높이를 따라가며 연주
  function playGlide(points, when, toTime) {
    const { a, o, gain } = voice();
    const t0 = a.currentTime + when;
    for (const p of points) o.frequency.setValueAtTime(freq(yToMidi(p.y)), a.currentTime + toTime(p.x));
    const tEnd = a.currentTime + toTime(points[points.length - 1].x) + 0.15;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
    gain.gain.setValueAtTime(0.22, tEnd - 0.05);
    gain.gain.linearRampToValueAtTime(0, tEnd);
    o.start(t0);
    o.stop(tEnd + 0.05);
  }

  function stopAll() {
    for (const o of sounding) {
      try {
        o.stop();
      } catch (e) {
        /* 이미 멈춤 */
      }
    }
    sounding.clear();
  }

  function liveStart(y) {
    const { a, o, gain } = voice();
    o.frequency.setValueAtTime(freq(yToMidi(y)), a.currentTime);
    gain.gain.setValueAtTime(0, a.currentTime);
    gain.gain.linearRampToValueAtTime(0.22, a.currentTime + 0.02);
    o.start();
    live = { o, gain };
  }
  function liveMove(y) {
    if (live) live.o.frequency.setTargetAtTime(freq(yToMidi(y)), audio().currentTime, 0.01);
  }
  function liveStop() {
    if (!live) return;
    const a = audio();
    live.gain.gain.setTargetAtTime(0, a.currentTime, 0.03);
    live.o.stop(a.currentTime + 0.2);
    live = null;
  }

  function playEvents(events, bpm) {
    stopAll();
    const spb = 60 / (bpm || 100);
    const t0 = events[0].start;
    for (const e of events) playNote(e.midi, (e.start - t0) * spb, Math.max(0.08, e.dur * spb * 0.92));
  }

  function playMine() {
    stopAll();
    const xs = [...state.dots.map((d) => d.x), ...state.strokes.map((s) => Math.min(...s.map((p) => p.x)))];
    if (!xs.length) return;
    const x0 = Math.min(...xs);
    const toTime = (x) => (x - x0) / CONFIG.pxPerSec;
    const dots = state.dots.slice().sort((a, b) => a.x - b.x);
    dots.forEach((d, i) => {
      const next = dots[i + 1];
      const dur = next ? Math.min(0.8, toTime(next.x) - toTime(d.x)) : 0.4;
      playNote(yToMidi(d.y), toTime(d.x), Math.max(0.08, dur * 0.9));
    });
    for (const s of state.strokes) {
      const pts = s.slice().sort((a, b) => a.x - b.x);
      playGlide(pts, toTime(pts[0].x), toTime);
    }
  }

  // ── 그리기 ───────────────────────────────────────────
  function redraw() {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.font = '12px sans-serif';
    for (const gd of CONFIG.guides) {
      const y = H * gd.at;
      g.strokeStyle = '#ddd';
      g.setLineDash([6, 6]);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#999';
      g.fillText(gd.label, 4, y - 4);
    }
    if (state.overlay) {
      g.strokeStyle = 'rgba(220,40,40,0.8)';
      g.lineWidth = 6;
      for (const s of state.overlay) {
        g.beginPath();
        g.moveTo(s.x1, H - s.y);
        g.lineTo(Math.max(s.x1 + 2, s.x2 - 2), H - s.y);
        g.stroke();
      }
    }
    g.strokeStyle = '#1a4fd6';
    g.lineWidth = 3;
    for (const s of state.strokes) {
      g.beginPath();
      s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      if (s.length === 1) g.lineTo(s[0].x + 1, s[0].y);
      g.stroke();
    }
    g.fillStyle = '#1a4fd6';
    for (const d of state.dots) {
      g.beginPath();
      g.arc(d.x, d.y, 6, 0, Math.PI * 2);
      g.fill();
    }
  }

  function pos(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  }

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const p = pos(ev);
    if (state.mode === 'dot') {
      state.dots.push(p);
      playNote(yToMidi(p.y), 0, 0.3);
    } else {
      canvas.setPointerCapture(ev.pointerId);
      state.current = [p];
      state.strokes.push(state.current);
      liveStart(p.y);
    }
    state.overlay = null;
    redraw();
    showInfo();
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!state.current) return;
    const p = pos(ev);
    const last = state.current[state.current.length - 1];
    if (Math.abs(p.x - last.x) + Math.abs(p.y - last.y) < 2) return;
    state.current.push(p);
    liveMove(p.y);
    redraw();
  });

  function endStroke() {
    if (!state.current) return;
    state.current = null;
    liveStop();
    showInfo();
  }
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  // ── 검색 ────────────────────────────────────────────
  // 화면 좌표(아래로 갈수록 y 증가) → 검색용 좌표(위로 갈수록 높음)
  function drawingForSearch() {
    return {
      strokes: state.strokes.map((s) => s.map((p) => ({ x: p.x, y: H - p.y }))),
      dots: state.dots.map((d) => ({ x: d.x, y: H - d.y })),
    };
  }

  function showInfo() {
    const info = Matcher.describeDrawing(drawingForSearch());
    if (!info.dotCount && !info.lineCount) {
      $('queryInfo').textContent = '아직 그린 것이 없습니다.';
      return;
    }
    $('queryInfo').textContent = `점 ${info.dotCount}개 · 선 ${info.lineCount}개 · 윤곽 ${info.contour || '-'}`;
  }

  function button(label, onClick) {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function runSearch() {
    const tag = $('tag').value;
    const t0 = performance.now();
    const results = Matcher.search(drawingForSearch(), SONGS, { tags: tag ? [tag] : [] });
    const ms = performance.now() - t0;
    const list = $('results');
    list.innerHTML = '';
    if (!results.length) {
      const li = document.createElement('li');
      li.textContent = '더 그려 주세요. (점은 3개 이상, 또는 선 하나)';
      list.appendChild(li);
      return;
    }
    for (const r of results) {
      const li = document.createElement('li');
      const head = document.createElement('div');
      head.innerHTML = `<b></b> <span class="meta"></span>`;
      head.querySelector('b').textContent = r.song.title;
      head.querySelector('.meta').textContent =
        `${r.song.by || ''} · ${r.song.tags.join(', ')} · 일치도 ${r.similarity}% · ` +
        `${r.startNote + 1}~${r.endNote}번째 음 · 윤곽 ${r.parsons}`;
      const row = document.createElement('div');
      row.className = 'row';
      row.append(
        button('그 구간 듣기', () => playEvents(r.notes, r.song.bpm)),
        button('내 그림에 겹쳐 보기', () => {
          state.overlay = r.overlay;
          redraw();
        }),
        button('곡 전체 듣기', () => playEvents(Matcher.songEvents(r.song), r.song.bpm))
      );
      li.append(head, row);
      list.appendChild(li);
    }
    const note = document.createElement('li');
    note.className = 'meta';
    note.style.listStyle = 'none';
    note.textContent = `검색 시간 ${ms.toFixed(0)}ms · 곡 ${SONGS.length}곡 중`;
    list.appendChild(note);
  }

  // ── 버튼·목록 ───────────────────────────────────────
  function setMode(m) {
    state.mode = m;
    $('modeLine').classList.toggle('on', m === 'line');
    $('modeDot').classList.toggle('on', m === 'dot');
  }
  $('modeLine').addEventListener('click', () => setMode('line'));
  $('modeDot').addEventListener('click', () => setMode('dot'));
  $('clear').addEventListener('click', () => {
    state.strokes = [];
    state.dots = [];
    state.overlay = null;
    $('results').innerHTML = '';
    redraw();
    showInfo();
  });
  $('playMine').addEventListener('click', playMine);
  $('stop').addEventListener('click', stopAll);
  $('search').addEventListener('click', runSearch);

  for (const t of Matcher.collectTags(SONGS)) {
    const o = document.createElement('option');
    o.value = t;
    o.textContent = t;
    $('tag').appendChild(o);
  }

  for (const s of SONGS) {
    const li = document.createElement('li');
    li.textContent = `${s.title} — ${s.by || ''} [${(s.tags || []).join(', ')}] `;
    try {
      const ev = Matcher.songEvents(s);
      li.appendChild(button('듣기', () => playEvents(ev, s.bpm)));
    } catch (e) {
      const err = document.createElement('span');
      err.className = 'err';
      err.textContent = `데이터 오류: ${e.message}`;
      li.appendChild(err);
    }
    $('songList').appendChild(li);
  }

  redraw();
})();
