class SoundManager {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;

    // ★ BGM各種のボリューム設定（0.0 〜 1.0）
    this.bgmVolumes = {
      normal: 0.075,  // 通常時BGMの音量（必要に応じて調整してください）
      fight: 0.10,   // バトル時BGMの音量
      ending: 0.125, // クリアBGMの音量
      lose: 0.125    // ゲームオーバーBGMの音量
    };

    // 1. 通常時BGM（ループ再生）
    this.normalBgm = new Audio('./snd/bgm_nomal.mp3');
    this.normalBgm.loop = true;
    this.normalBgm.preload = 'auto';
    this.normalBgm.volume = this.bgmVolumes.normal;

    // 2. バトル時BGM（ループ再生）
    this.fightBgm = new Audio('./snd/bgm_fight.mp3');
    this.fightBgm.loop = true;
    this.fightBgm.preload = 'auto';
    this.fightBgm.volume = this.bgmVolumes.fight;

    this.currentBgmMode = 'none'; // 'none' | 'normal' | 'fight'

    // 3. ゲームクリア終了時のBGM
    this.endingBgm = new Audio('./snd/ending.mp3');
    this.endingBgm.loop = false;
    this.endingBgm.volume = this.bgmVolumes.ending;

    // 4. ゲームオーバー時のBGM
    this.loseBgm = new Audio('./snd/lose.mp3');
    this.loseBgm.loop = false;
    this.loseBgm.volume = this.bgmVolumes.lose;

    // 5. 必殺技ボイス・SE（red_arrow.mp3）
    this.specialSe = new Audio('./snd/red_arrow.mp3');
    this.specialSe.volume = 0.85;

    // 6. ナイフ取得ボイス・SE（red_knife.mp3）
    this.knifeSe = new Audio('./snd/red_knife.mp3');
    this.knifeSe.volume = 0.85;
  }

  // スタートボタンクリック時にオーディオコンテキストを有効化＆BGMのロック解除
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    // ユーザー操作の瞬間に fightBgm も一度 load() していつでも即再生できるようにする
    if (this.fightBgm) {
      this.fightBgm.load();
    }
  }

  // 効果音用のノイズバッファ生成
  createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 1.5;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; bufferSize > i; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  // ★ BGM再生（mode: 'normal' = 通常時 / 'fight' = バトル時）
  playBgm(mode = 'normal') {
    const targetAudio = mode === 'fight' ? this.fightBgm : this.normalBgm;
    const targetVol = this.bgmVolumes[mode] !== undefined ? this.bgmVolumes[mode] : 0.1;
    if (!targetAudio) return;

    // すでに同じモードで再生中なら音量だけ同期して終了
    if (this.currentBgmMode === mode && !targetAudio.paused) {
      targetAudio.volume = targetVol;
      return;
    }

    // 他のBGMを確実に停止してから切り替え
    this.stopBgm();
    this.currentBgmMode = mode;

    targetAudio.volume = targetVol;
    targetAudio.currentTime = 0;

    const playPromise = targetAudio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          // 再生開始直後にもう一度 volume を適用（一部ブラウザの音量リセット対策）
          targetAudio.volume = targetVol;
        })
        .catch((err) => {
          console.warn(`BGM(${mode})の再生に失敗しました。ファイル名・パスを確認してください:`, targetAudio.src, err);
        });
    }
  }

  // 通常BGM・バトルBGMを停止
  stopBgm() {
    [this.normalBgm, this.fightBgm].forEach((audio) => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    this.currentBgmMode = 'none';
  }

  // すべてのBGM（通常・バトル・エンディング・ゲームオーバー）を停止する
  stopAllBgm() {
    [this.normalBgm, this.fightBgm, this.endingBgm, this.loseBgm].forEach((audio) => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    this.currentBgmMode = 'none';
  }

  // 1. 空振り音（シュッ！）
  playSwing(isHeavy = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = isHeavy ? 0.22 : 0.13;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.5;
    filter.frequency.setValueAtTime(isHeavy ? 600 : 900, now);
    filter.frequency.exponentialRampToValueAtTime(isHeavy ? 180 : 280, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start(now);
    noise.stop(now + duration);
  }

  // 2. パンチヒット音（バシッ！ / 3段目はドゴォン！）
  playPunchHit(isFinisher = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = isFinisher ? 0.28 : 0.14;

    const osc = this.ctx.createOscillator();
    osc.type = isFinisher ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isFinisher ? 180 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + duration);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(isFinisher ? 0.45 : 0.35, now);
    oscGain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFinisher ? 1800 : 1200, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.3, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + duration * 0.8);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  // 3. ハイキックヒット音（ズドンッ！）
  playKickHit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = 0.25;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);

    this.playSwing(true);
  }

  // 4. 怪獣撃破（吹き飛び爆発）音
  playEnemyKo() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = 0.55;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.35);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.15, now);
    oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  // 5. 必殺技：./snd/red_arrow.mp3 を再生（＋衝撃波SE）
  playSpecial() {
    if (this.specialSe) {
      this.specialSe.currentTime = 0;
      this.specialSe.play().catch((err) => console.warn('red_arrow.mp3再生失敗:', err));
    }

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = 0.65;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + duration);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  // 6. 主人公の被弾音
  playPlayerHurt() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = 0.25;

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  // 7. ゲームオーバー時のBGM：./snd/lose.mp3
  playGameOver() {
    this.stopAllBgm();
    if (this.loseBgm) {
      this.loseBgm.volume = this.bgmVolumes.lose;
      this.loseBgm.currentTime = 0;
      this.loseBgm.play().catch(() => {
        this.playFallbackGameOver();
      });
    }
  }

  playFallbackGameOver() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 293.66, 261.63, 196.00];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.18;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  // 8. ナイフゲット時：./snd/red_knife.mp3
  playPickup() {
    if (this.knifeSe) {
      this.knifeSe.currentTime = 0;
      this.knifeSe.play().catch(() => {
        this.playFallbackPickup();
      });
    }
  }

  playFallbackPickup() {
    if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [880, 1318.5, 1760];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.045;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.28, start);
        gain.gain.exponentialRampToValueAtTime(0.01, start + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.25);
      });
    }

    // 9. ゲーム終了（クリア）時のBGM：./snd/ending.mp3
    playVictory() {
    this.stopAllBgm();
    if (this.endingBgm) {
      this.endingBgm.volume = this.bgmVolumes.ending;
      this.endingBgm.currentTime = 0;
      this.endingBgm.play().catch(() => {
        this.playFallbackVictory();
      });
    }
  }

  playFallbackVictory() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    const times = [0, 0.14, 0.28, 0.45];
    const durations = [0.18, 0.18, 0.18, 0.85];
    notes.forEach((freq, idx) => {
      const start = now + times[idx];
      const dur = durations[idx];
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.35, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    });
  }
}