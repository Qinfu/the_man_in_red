class SoundManager {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.currentBgmMode = 'none';

    // BGMボリューム設定
    this.bgmVolumes = {
      normal: 0.05,
      fight: 0.10,
      ending: 0.125,
      lose: 0.125
    };

    this.audios = {
      normal: this.createAudio('./snd/bgm_nomal.mp3', true, this.bgmVolumes.normal),
      fight: this.createAudio('./snd/bgm_fight.mp3', true, this.bgmVolumes.fight),
      ending: this.createAudio('./snd/ending.mp3', false, this.bgmVolumes.ending),
      lose: this.createAudio('./snd/lose.mp3', false, this.bgmVolumes.lose),
      special: this.createAudio('./snd/red_arrow.mp3', false, 0.85),
      knife: this.createAudio('./snd/red_knife.mp3', false, 0.85)
    };
  }

  createAudio(src, loop, volume) {
    const audio = new Audio(src);
    audio.loop = loop;
    audio.preload = 'auto';
    audio.volume = volume;
    return audio;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      const bufferSize = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; bufferSize > i; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.audios.fight.load();
  }

  playBgm(mode = 'normal') {
    const target = this.audios[mode];
    const vol = this.bgmVolumes[mode] ?? 0.1;
    if (!target) return;

    if (this.currentBgmMode === mode && !target.paused) {
      target.volume = vol;
      return;
    }

    this.stopBgm();
    this.currentBgmMode = mode;
    target.volume = vol;
    target.currentTime = 0;

    target.play()
      .then(() => { target.volume = vol; })
      .catch((err) => console.warn(`BGM(${mode})再生エラー:`, err));
  }

  stopBgm() {
    ['normal', 'fight'].forEach((key) => {
      this.audios[key].pause();
      this.audios[key].currentTime = 0;
    });
    this.currentBgmMode = 'none';
  }

  stopAllBgm() {
    ['normal', 'fight', 'ending', 'lose'].forEach((key) => {
      this.audios[key].pause();
      this.audios[key].currentTime = 0;
    });
    this.currentBgmMode = 'none';
  }

  // 音程が急降下・急上昇するシンセ音ヘルパー（元の重厚な打撃音を再現）
  playPitchSweep(type, freqStart, freqEnd, duration, gainVal, delay = 0) {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);

    gain.gain.setValueAtTime(gainVal, start);
    gain.gain.exponentialRampToValueAtTime(0.01, start + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  }

  // 共通ノイズエフェクト再生ヘルパー
  playNoise(filterType, freqStart, freqEnd, duration, gainVal, qVal = 1.0) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    noise.buffer = this.noiseBuffer;
    filter.type = filterType;
    filter.Q.value = qVal;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== null) {
      filter.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  // 1. 空振り音（シュッ！）
  playSwing(isHeavy = false) {
    this.playNoise('bandpass', isHeavy ? 600 : 900, isHeavy ? 180 : 280, isHeavy ? 0.22 : 0.13, 0.25, 2.5);
  }

  // 2. パンチヒット音（元の重厚なバシッ！ / 3段目はドゴォン！）
  playPunchHit(isFinisher = false) {
    const dur = isFinisher ? 0.28 : 0.14;
    this.playPitchSweep(isFinisher ? 'sawtooth' : 'triangle', isFinisher ? 180 : 220, 35, dur, isFinisher ? 0.45 : 0.35);
    this.playNoise('lowpass', isFinisher ? 1800 : 1200, null, dur * 0.8, 0.3);
  }

  // 3. ハイキックヒット音（元のズドンッ！）
  playKickHit() {
    this.playPitchSweep('sine', 160, 28, 0.25, 0.55);
    this.playSwing(true);
  }

  // 4. 怪獣撃破（吹き飛び爆発）音
  playEnemyKo() {
    this.playNoise('lowpass', 900, 90, 0.55, 0.45);
    this.playPitchSweep('sine', 220, 680, 0.35, 0.15);
  }

  // 5. 必殺技：red_arrow.mp3 ＋ 衝撃波ノイズ
  playSpecial() {
    this.audios.special.currentTime = 0;
    this.audios.special.play().catch(() => {});
    this.playNoise('bandpass', 1200, 120, 0.65, 0.45, 1.2);
  }

  // 6. 主人公の被弾音（元のガツン！）
  playPlayerHurt() {
    this.playPitchSweep('square', 140, 42, 0.25, 0.35);
  }

  // 7. ナイフ取得音：red_knife.mp3
  playPickup() {
    this.audios.knife.currentTime = 0;
    this.audios.knife.play().catch(() => {
      [880, 1318.5, 1760].forEach((freq, i) => {
        this.playPitchSweep('sine', freq, freq, 0.25, 0.28, i * 0.045);
      });
    });
  }

  // 8. ゲームオーバー時のBGM：lose.mp3
  playGameOver() {
    this.stopAllBgm();
    this.audios.lose.currentTime = 0;
    this.audios.lose.play().catch(() => {
      [329.63, 293.66, 261.63, 196.00].forEach((freq, i) => {
        this.playPitchSweep('triangle', freq, freq, 0.35, 0.3, i * 0.18);
      });
    });
  }

  // 9. ゲームクリア時のBGM：ending.mp3
  playVictory() {
    this.stopAllBgm();
    this.audios.ending.currentTime = 0;
    this.audios.ending.play().catch(() => {
      const notes = [523.25, 659.25, 783.99, 1046.50];
      const times = [0, 0.14, 0.28, 0.45];
      const durs = [0.18, 0.18, 0.18, 0.85];
      notes.forEach((freq, i) => {
        this.playPitchSweep('triangle', freq, freq, durs[i], 0.35, times[i]);
      });
    });
  }
}

const sound = new SoundManager();
