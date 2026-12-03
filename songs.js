// 곡 데이터 — 곡을 더하려면 아래 목록에 한 줄(객체 하나)만 추가하면 된다.
// 화면의 장르 선택은 여기 tags에서 자동으로 만들어진다.
//
// notes 적는 법: 음 이름 + 옥타브(C4 = 가운데 도), 샵은 #, 플랫은 b (예: F#4, Bb3)
//   "/숫자"는 길이(4분음표 = 1, 생략하면 1). r은 쉼표. | 는 마디 구분용이며 무시된다.
// bpm은 들려줄 빠르기(생략하면 100).
// 모두 저작권이 끝난 곡의 주선율만 적었다. 조(key)는 검색에 영향이 없다.
(function (root) {
  const SONGS = [
    // ── 동요 ──────────────────────────────────────────
    {
      id: 'twinkle', title: '반짝반짝 작은별', by: '프랑스 민요', tags: ['동요'],
      notes: 'C4 C4 G4 G4 A4 A4 G4/2 | F4 F4 E4 E4 D4 D4 C4/2 | G4 G4 F4 F4 E4 E4 D4/2 | G4 G4 F4 F4 E4 E4 D4/2 | C4 C4 G4 G4 A4 A4 G4/2 | F4 F4 E4 E4 D4 D4 C4/2',
    },
    {
      id: 'nabiya', title: '나비야', by: '독일 민요', tags: ['동요'],
      notes: 'G4 E4 E4/2 | F4 D4 D4/2 | C4 D4 E4 F4 | G4 G4 G4/2 | G4 E4 E4/2 | F4 D4 D4/2 | C4 E4 G4 G4 | E4 E4 E4/2 | D4 D4 D4 D4 | D4 E4 F4/2 | E4 E4 E4 E4 | E4 F4 G4/2 | G4 E4 E4/2 | F4 D4 D4/2 | C4 E4 G4 G4 | C4/2',
    },
    {
      id: 'airplane', title: '떴다 떴다 비행기', by: '미국 민요', tags: ['동요'],
      notes: 'E4 D4 C4 D4 | E4 E4 E4/2 | D4 D4 D4/2 | E4 G4 G4/2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4/4',
    },
    {
      id: 'birthday', title: '생일 축하합니다', by: '힐 자매', tags: ['동요'], bpm: 110,
      notes: 'G4/.75 G4/.25 A4 G4 C5 B4/2 | G4/.75 G4/.25 A4 G4 D5 C5/2 | G4/.75 G4/.25 G5 E5 C5 B4 A4/2 | F5/.75 F5/.25 E5 C5 D5 C5/2',
    },
    {
      id: 'london_bridge', title: '런던 다리', by: '영국 민요', tags: ['동요'],
      notes: 'G4/1.5 A4/.5 G4 F4 | E4 F4 G4/2 | D4 E4 F4/2 | E4 F4 G4/2 | G4/1.5 A4/.5 G4 F4 | E4 F4 G4/2 | D4/2 G4/2 | E4 C4/3',
    },
    {
      id: 'auld_lang_syne', title: '올드 랭 사인 (석별의 정)', by: '스코틀랜드 민요', tags: ['동요'],
      notes: 'G3 | C4/1.5 C4/.5 C4 E4 | D4/1.5 C4/.5 D4 E4 | C4/1.5 C4/.5 E4 G4 | A4/3 A4 | G4/1.5 E4/.5 E4 C4 | D4/1.5 C4/.5 D4 E4 | C4/1.5 A3/.5 A3 G3 | C4/3',
    },
    {
      id: 'oh_susanna', title: '오 수재너', by: '포스터', tags: ['동요'], bpm: 120,
      notes: 'C4/.5 D4/.5 | E4 G4 G4/1.5 A4/.5 | G4 E4 C4/1.5 D4/.5 | E4 E4 D4 C4 | D4/3 C4/.5 D4/.5 | E4 G4 G4/1.5 A4/.5 | G4 E4 C4/1.5 D4/.5 | E4 E4 D4 D4 | C4/4',
    },
    {
      id: 'clementine', title: '클레멘타인 (넓고 넓은 바닷가에)', by: '미국 민요', tags: ['동요'],
      notes: 'C4/.75 C4/.25 C4 G3 | E4/.75 E4/.25 E4 C4 | C4/.75 E4/.25 G4/1.5 G4/.5 | F4/.75 E4/.25 D4/2 | D4/.75 E4/.25 F4 F4 | E4/.75 D4/.25 E4 C4 | C4/.75 E4/.25 D4/1.5 G3/.5 | B3/.75 D4/.25 C4/2',
    },
    {
      id: 'row_your_boat', title: 'Row Row Row Your Boat', by: '미국 동요', tags: ['동요'],
      notes: 'C4/1.5 C4/1.5 | C4 D4/.5 E4/1.5 | E4 D4/.5 E4 F4/.5 | G4/3 | C5/.5 C5/.5 C5/.5 G4/.5 G4/.5 G4/.5 | E4/.5 E4/.5 E4/.5 C4/.5 C4/.5 C4/.5 | G4 F4/.5 E4 D4/.5 | C4/3',
    },
    {
      id: 'frere_jacques', title: 'Frère Jacques (존 형제)', by: '프랑스 민요', tags: ['동요'],
      notes: 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4/2 | E4 F4 G4/2 | G4/.5 A4/.5 G4/.5 F4/.5 E4 C4 | G4/.5 A4/.5 G4/.5 F4/.5 E4 C4 | C4 G3 C4/2 | C4 G3 C4/2',
    },

    // ── 캐롤 ──────────────────────────────────────────
    {
      id: 'jingle_bells', title: '징글벨', by: '피어폰트', tags: ['캐롤'], bpm: 120,
      notes: 'E4 E4 E4/2 | E4 E4 E4/2 | E4 G4 C4/1.5 D4/.5 | E4/4 | F4 F4 F4/1.5 F4/.5 | F4 E4 E4 E4/.5 E4/.5 | E4 D4 D4 E4 | D4/2 G4/2 | E4 E4 E4/2 | E4 E4 E4/2 | E4 G4 C4/1.5 D4/.5 | E4/4 | F4 F4 F4/1.5 F4/.5 | F4 E4 E4 E4/.5 E4/.5 | G4 G4 F4 D4 | C4/4',
    },
    {
      id: 'silent_night', title: '고요한 밤 거룩한 밤', by: '그루버', tags: ['캐롤'], bpm: 90,
      notes: 'G4/1.5 A4/.5 G4 E4/3 | G4/1.5 A4/.5 G4 E4/3 | D5/2 D5 B4/3 | C5/2 C5 G4/3 | A4/2 A4 C5/1.5 B4/.5 A4 | G4/1.5 A4/.5 G4 E4/3 | A4/2 A4 C5/1.5 B4/.5 A4 | G4/1.5 A4/.5 G4 E4/3 | D5/2 D5 F5/1.5 D5/.5 B4 | C5/3 E5/3 | C5 G4 E4 G4/1.5 F4/.5 D4 | C4/6',
    },
    {
      id: 'joy_to_the_world', title: '기쁘다 구주 오셨네', by: '헨델 (메이슨 편곡)', tags: ['캐롤'],
      notes: 'C5/2 B4/1.5 A4/.5 | G4/3 F4 | E4/2 D4/2 | C4/3 G4 | A4/3 A4 | B4/3 B4 | C5/3 C5 | C5 B4 A4 G4 | G4/1.5 F4/.5 E4 C5 | C5 B4 A4 G4 | G4/1.5 F4/.5 E4 E4',
    },

    // ── 클래식 ────────────────────────────────────────
    {
      id: 'fur_elise', title: '엘리제를 위하여', by: '베토벤', tags: ['클래식'], bpm: 160,
      notes: 'E5/.5 D#5/.5 | E5/.5 D#5/.5 E5/.5 B4/.5 D5/.5 C5/.5 | A4/1.5 C4/.5 E4/.5 A4/.5 | B4/1.5 E4/.5 G#4/.5 B4/.5 | C5/1.5 E4/.5 E5/.5 D#5/.5 | E5/.5 D#5/.5 E5/.5 B4/.5 D5/.5 C5/.5 | A4/1.5 C4/.5 E4/.5 A4/.5 | B4/1.5 E4/.5 C5/.5 B4/.5 | A4/3',
    },
    {
      id: 'ode_to_joy', title: '환희의 송가 (교향곡 9번)', by: '베토벤', tags: ['클래식'], bpm: 110,
      notes: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4/1.5 D4/.5 D4/2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4/1.5 C4/.5 C4/2 | D4 D4 E4 C4 | D4 E4/.5 F4/.5 E4 C4 | D4 E4/.5 F4/.5 E4 D4 | C4 D4 G3/2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4/1.5 C4/.5 C4/2',
    },
    {
      id: 'beethoven5', title: '운명 교향곡 (교향곡 5번) 도입', by: '베토벤', tags: ['클래식'], bpm: 120,
      notes: 'G4/.5 G4/.5 G4/.5 Eb4/2.5 | F4/.5 F4/.5 F4/.5 D4/4 | G4/.5 G4/.5 G4/.5 Eb4/.5 | Ab4/.5 Ab4/.5 Ab4/.5 G4/.5 | Eb5/.5 Eb5/.5 Eb5/.5 C5/2',
    },
    {
      id: 'eine_kleine', title: '아이네 클라이네 나흐트무지크', by: '모차르트', tags: ['클래식'], bpm: 120,
      notes: 'G4 r/.5 D4/.5 G4 r/.5 D4/.5 | G4/.5 D4/.5 G4/.5 B4/.5 D5/2 | C5 r/.5 A4/.5 C5 r/.5 A4/.5 | C5/.5 A4/.5 F#4/.5 A4/.5 D4/2',
    },
    {
      id: 'vivaldi_spring', title: '사계 중 봄', by: '비발디', tags: ['클래식'], bpm: 100,
      notes: 'E4 | G#4 G#4 G#4 F#4/.5 E4/.5 | B4/3 B4/.5 A4/.5 | G#4 G#4 G#4 F#4/.5 E4/.5 | B4/3 B4/.5 A4/.5 | G#4 A4 B4 A4 | G#4 F#4/2',
    },
    {
      id: 'turkish_march', title: '터키 행진곡', by: '모차르트', tags: ['클래식'], bpm: 120,
      notes: 'B4/.25 A4/.25 G#4/.25 A4/.25 C5 | D5/.25 C5/.25 B4/.25 C5/.25 E5 | F5/.25 E5/.25 D#5/.25 E5/.25 B5/.25 A5/.25 G#5/.25 A5/.25 | B5/.25 A5/.25 G#5/.25 A5/.25 C6/2',
    },
    {
      id: 'canon', title: '캐논', by: '파헬벨', tags: ['클래식'], bpm: 120,
      notes: 'F#5/2 E5/2 D5/2 C#5/2 | B4/2 A4/2 B4/2 C#5/2 | D5/2 C#5/2 B4/2 A4/2 | G4/2 F#4/2 G4/2 E4/2',
    },
    {
      id: 'bridal_chorus', title: '결혼 행진곡 (로엔그린)', by: '바그너', tags: ['클래식'], bpm: 80,
      notes: 'C4 F4/.75 F4/.25 F4/2 | C4 G4/.75 E4/.25 F4/2 | C4 F4/.75 Bb4/.25 Bb4 A4/.75 G4/.25 | F4/.75 E4/.25 F4/.75 G4/.25 F4/2',
    },
    {
      id: 'bach_minuet', title: '미뉴에트 G장조', by: '바흐(페촐트)', tags: ['클래식'], bpm: 120,
      notes: 'D5 G4/.5 A4/.5 B4/.5 C5/.5 | D5 G4 G4 | E5 C5/.5 D5/.5 E5/.5 F#5/.5 | G5 G4 G4 | C5 D5/.5 C5/.5 B4/.5 A4/.5 | B4 C5/.5 B4/.5 A4/.5 G4/.5 | F#4 G4/.5 A4/.5 B4/.5 G4/.5 | A4/3',
    },
    {
      id: 'new_world', title: '신세계 교향곡 2악장 (꿈속의 고향)', by: '드보르자크', tags: ['클래식'], bpm: 70,
      notes: 'E4/1.5 G4/.5 G4/2 | E4/1.5 D4/.5 C4/2 | D4/1.5 E4/.5 G4/1.5 E4/.5 | D4/4 | E4/1.5 G4/.5 G4/2 | E4/1.5 D4/.5 C4/2 | D4/1.5 E4/.5 D4/1.5 C4/.5 | C4/4',
    },
    {
      id: 'brahms_lullaby', title: '자장가', by: '브람스', tags: ['클래식'], bpm: 90,
      notes: 'E4/.5 E4/.5 | G4/2 E4/.5 E4/.5 | G4/2 E4/.5 G4/.5 | C5 B4/1.5 A4/.5 | A4 G4 D4/.5 E4/.5 | F4 D4 D4/.5 E4/.5 | F4/2 D4/.5 F4/.5 | B4/.5 A4/.5 G4 B4 | C5/2',
    },
  ];

  if (typeof module === 'object' && module.exports) module.exports = SONGS;
  else root.SONGS = SONGS;
})(typeof self !== 'undefined' ? self : this);
