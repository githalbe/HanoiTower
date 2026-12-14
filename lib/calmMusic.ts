/* ---------------------------------------------------------------
   은은한 배경 음악 (직접 만든 곡, 음원 파일 없이 브라우저에서 합성)
   - 느린 화음(레 · 시 · 솔 · 라)이 두 마디씩 부드럽게 바뀐다
   - 그 위로 5음(레 미 파♯ 라 시) 종소리 가락이 드문드문, 메아리와 함께 울린다
   - 소리는 작게. 생각을 방해하지 않도록 박자 소리는 없다
   --------------------------------------------------------------- */

const BPM = 64;
const STEP = 60 / BPM / 2; // 8분음표 하나(초)
const BAR = STEP * 8;
const AHEAD = 0.3; // 이만큼 앞서 예약해 두어 화면이 잠깐 버벅여도 끊기지 않게 한다
const VOLUME = 0.2;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// 두 마디마다 바뀌는 화음(미디 번호). 맨 앞이 뿌리음
const CHORDS = [
  [50, 57, 64, 66, 69], // 레 (D add9)
  [47, 54, 62, 66, 69], // 시 단조 (Bm7)
  [43, 55, 59, 62, 66], // 솔 (Gmaj7)
  [45, 57, 59, 64, 69], // 라 (Asus2)
];

// 여덟 마디 가락: [마디, 칸(0-7), 음]
const MELODY: [number, number, number][] = [
  [0, 0, 78], [0, 3, 76], [0, 4, 74],
  [1, 0, 69], [1, 6, 71],
  [2, 0, 74], [2, 2, 78], [2, 4, 81],
  [3, 0, 78],
  [4, 0, 83], [4, 2, 81], [4, 4, 78], [4, 6, 76],
  [5, 0, 74],
  [6, 0, 76], [6, 3, 78], [6, 4, 81],
  [7, 0, 76], [7, 4, 69],
];
// 두 번째 돌 때 가끔 더해지는 높은 별빛 소리
const SPARKLE = [86, 88, 90, 93, 95];

export class CalmMusic {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private pad!: BiquadFilterNode;
  private bell!: GainNode;
  private echo!: DelayNode;
  private timer = 0;
  private next = 0;
  private pos = 0;
  private loop = 0;
  private enabled = true;

  /** 브라우저는 사용자가 누르기 전에는 소리를 막으므로, 누르거나 키를 칠 때 부른다 */
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      try { this.build(); } catch { this.ctx = null; return; }
    }
    if (this.ctx && this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {});
  }

  /** start 가 false 면 켜짐/꺼짐만 기억하고 소리는 첫 입력 때 시작한다 */
  setEnabled(on: boolean, start = true) {
    this.enabled = on;
    if (on && start) this.unlock();
    if (this.ctx) this.master.gain.setTargetAtTime(on ? VOLUME : 0, this.ctx.currentTime, 0.3);
  }

  /** 탭을 가리면 멈추고, 돌아오면 이어서 튼다 */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => {});
    else if (this.enabled) void this.ctx.resume().catch(() => {});
  }

  dispose() {
    window.clearInterval(this.timer);
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private build() {
    const ctx = new AudioContext();
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    // 처음에는 몇 초에 걸쳐 천천히 커진다
    this.master.gain.setTargetAtTime(this.enabled ? VOLUME : 0, ctx.currentTime, 1.5);
    this.master.connect(comp);

    // 화음은 부드럽게 깎아 낸다
    this.pad = ctx.createBiquadFilter();
    this.pad.type = 'lowpass';
    this.pad.frequency.value = 900;
    this.pad.Q.value = 0.5;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.5;
    this.pad.connect(padGain).connect(this.master);
    // 천천히 숨 쉬듯 밝아졌다 어두워진다
    const breathe = ctx.createOscillator();
    const breatheAmt = ctx.createGain();
    breathe.frequency.value = 0.07;
    breatheAmt.gain.value = 250;
    breathe.connect(breatheAmt).connect(this.pad.frequency);
    breathe.start();

    this.bell = ctx.createGain();
    this.bell.gain.value = 0.55;
    this.bell.connect(this.master);

    // 종소리 메아리
    this.echo = ctx.createDelay(2);
    this.echo.delayTime.value = STEP * 3;
    const back = ctx.createGain();
    back.gain.value = 0.4;
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 2200;
    this.echo.connect(echoLp).connect(back).connect(this.echo);
    echoLp.connect(this.bell);

    this.pos = 0;
    this.loop = 0;
    this.next = ctx.currentTime + 0.15;
    this.timer = window.setInterval(() => this.schedule(), 80);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05; // 밀린 음을 한꺼번에 쏟지 않는다
    while (this.next < ctx.currentTime + AHEAD) {
      this.playStep(this.pos, this.next);
      this.pos = (this.pos + 1) % 64;
      if (this.pos === 0) this.loop++;
      this.next += STEP;
    }
  }

  private playStep(pos: number, t: number) {
    const bar = Math.floor(pos / 8);
    const i = pos % 8;

    // 두 마디마다 화음을 바꾼다. 다음 화음과 살짝 겹치게 길게 남긴다
    if (bar % 2 === 0 && i === 0) {
      const chord = CHORDS[bar / 2];
      this.padNote(hz(chord[0] - 12), t, BAR * 2, 0.16, 'sine');
      for (const n of chord) this.padNote(hz(n), t, BAR * 2, 0.045, 'triangle');
    }

    for (const [b, s, n] of MELODY) {
      if (b === bar && s === i) this.ring(hz(n), t, 0.11);
    }

    // 두 번째 돌 때부터 가끔 높은 소리가 반짝인다 (홀수 칸에만, 가락과 겹치지 않게)
    if (this.loop > 0 && i % 2 === 1 && Math.random() < 0.06) {
      this.ring(hz(SPARKLE[Math.floor(Math.random() * SPARKLE.length)]), t, 0.035);
    }
  }

  /** 천천히 차오르고 천천히 사라지는 화음 한 음 */
  private padNote(freq: number, t: number, len: number, vol: number, type: OscillatorType) {
    const ctx = this.ctx!;
    const end = t + len + 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 1.6);
    g.gain.setValueAtTime(vol, t + len - 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(this.pad);
    for (const cents of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = cents;
      o.connect(g);
      o.start(t);
      o.stop(end + 0.05);
    }
  }

  /** 맑은 종소리: 기본음에 높은 배음을 조금 섞는다 */
  private ring(freq: number, t: number, vol: number) {
    const ctx = this.ctx!;
    const len = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(this.bell);
    g.connect(this.echo);
    for (const [mul, amt] of [[1, 1], [2.76, 0.12]] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq * mul;
      og.gain.value = amt;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }
}
