// --- 世界の大きさ（一周の距離・デフォルト 200m / 20の倍数で変更可能） ---
const WORLD_SIZE = 150;

// --- ゲームクリア目標撃破数（変数で管理・デフォルト 50） ---
const TARGET_KO_COUNT = 100;

// --- ★ ナイフの使用可能回数（変数で管理・デフォルト 3回） ---
const KNIFE_MAX_USES = 3;

// --- シーン・カメラ・レンダラー ---
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// --- ステージ（球形ループ採石場フィールド）を生成 ---
const stage = new Stage(scene, WORLD_SIZE);

// --- ゲーム状態管理 ---
let isGameStarted = false;
let isGameOver = false;
let isGameClear = false;
let clearTimer = 0;
let koCount = 0;
let comboCount = 0;
let comboTimer = 0;
let hitStopTimer = 0;
let cameraShake = 0;
let titleCamAngle = 0;
let prevHp = 100;

// UIに目標撃破数を反映
document.getElementById('target-ko-count').innerText = TARGET_KO_COUNT;
document.getElementById('clear-target-ko').innerText = TARGET_KO_COUNT;

// --- インスタンス生成 ---
const player = new Player(scene);
player.mesh.position.y = stage.getHeightAt(0, 0);

const itemManager = new ItemManager(scene, KNIFE_MAX_USES);
itemManager.spawnKnife(player.mesh.position, stage);

const enemyManager = new EnemyManager(scene, () => {
  if (isGameClear || isGameOver) return;

  koCount++;
  document.getElementById('ko-count').innerText = koCount;
  player.addSp(15);
  sound.playEnemyKo();

  // ゲーム全体の怪獣（TARGET_KO_COUNT 体）をすべて倒したらゲームクリア
  if (koCount >= TARGET_KO_COUNT) {
    showGameClear();
  }
}, TARGET_KO_COUNT);

enemyManager.spawnKaiju(player.mesh.position, stage);
enemyManager.spawnKaiju(player.mesh.position, stage);

// --- マウス照準（向き変更）用の設定 ---
const raycaster = new THREE.Raycaster();
const mouseNDC = new THREE.Vector2();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const mouseTarget = new THREE.Vector3();
let hasMouseMoved = false;

window.addEventListener('mousemove', (e) => {
  mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  hasMouseMoved = true;
});

function updateMouseTarget() {
  if (!hasMouseMoved) return null;
  aimPlane.constant = -player.mesh.position.y;
  raycaster.setFromCamera(mouseNDC, camera);
  const hit = raycaster.ray.intersectPlane(aimPlane, mouseTarget);
  return hit ? mouseTarget : null;
}

// --- 被弾時の視覚演出 ---
function showDamageFeedback(damageAmount) {
  const flashEl = document.getElementById('damage-flash');
  flashEl.style.opacity = 1;
  setTimeout(() => {
    flashEl.style.opacity = 0;
  }, 150);

  const headPos = player.mesh.position.clone();
  headPos.y += 2.3;
  headPos.project(camera);

  const screenX = (headPos.x * 0.5 + 0.5) * window.innerWidth;
  const screenY = (-headPos.y * 0.5 + 0.5) * window.innerHeight;

  const popup = document.createElement('div');
  popup.className = 'damage-popup';
  popup.innerText = `-${damageAmount}`;
  popup.style.left = `${screenX}px`;
  popup.style.top = `${screenY}px`;
  document.body.appendChild(popup);

  setTimeout(() => {
    popup.remove();
  }, 700);
}

// --- ゲームオーバー表示ファンクション ---
function showGameOver() {
  isGameOver = true;
  sound.stopBgm();
  document.getElementById('final-ko-count').innerText = koCount;
  document.getElementById('gameover-screen').style.display = 'flex';
  document.getElementById('combo').style.opacity = 0;
}

// --- ゲームクリア表示＆演出開始ファンクション ---
function showGameClear() {
  isGameClear = true;
  clearTimer = 0;
  hitStopTimer = 0;
  cameraShake = 0;

  sound.stopBgm();
  sound.playVictory();

  enemyManager.reset();
  itemManager.reset();

  // まずは立ち止まった基本姿勢にセット（カメラが寄ってからゆっくりポーズをとる）
  player.prepareVictoryPose();

  document.getElementById('combo').style.opacity = 0;
  document.getElementById('knife-status').style.display = 'none';
  document.getElementById('clear-screen').style.display = 'flex';
}

const sound = new SoundManager();

// --- リトライ処理ファンクション ---
function retryGame() {
  isGameOver = false;
  isGameClear = false;
  clearTimer = 0;
  koCount = 0;
  comboCount = 0;
  comboTimer = 0;
  hitStopTimer = 0;
  cameraShake = 0;
  prevHp = 100;

  sound.stopAllBgm();

  for (const code in keys) {
    keys[code] = false;
  }

  document.getElementById('ko-count').innerText = '0';
  document.getElementById('combo').style.opacity = 0;
  document.getElementById('gameover-screen').style.display = 'none';
  document.getElementById('clear-screen').style.display = 'none';

  player.reset(stage);
  stage.update(player.mesh.position);

  itemManager.reset();
  itemManager.spawnKnife(player.mesh.position, stage);

  enemyManager.reset();
  enemyManager.spawnKaiju(player.mesh.position, stage);
  enemyManager.spawnKaiju(player.mesh.position, stage);

  sound.playBgm('normal'); // ★ リトライ時も通常BGMからスタート
  clock.getDelta();
}


// --- スタートボタン＆リトライボタン処理 ---
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const retryBtn = document.getElementById('retry-btn');
const clearRetryBtn = document.getElementById('clear-retry-btn');

startBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.init();
  sound.playBgm('normal'); // ★ ゲーム開始時は通常BGMを再生
  startScreen.style.display = 'none';
  isGameStarted = true;
  clock.getDelta();
});

retryBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  retryGame();
});

clearRetryBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  retryGame();
});

// --- 操作方法パネルの最小化（折りたたみ）切り替え ---
const controlsPanel = document.getElementById('controls');
const toggleControlsBtn = document.getElementById('toggle-controls-btn');

if (controlsPanel && toggleControlsBtn) {
  toggleControlsBtn.addEventListener('mousedown', (e) => {
    e.stopPropagation();
  });

  toggleControlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isMinimized = controlsPanel.classList.toggle('minimized');
    toggleControlsBtn.innerText = isMinimized ? '▼ 開く' : '▲ 閉じる';
  });
}


// --- 入力管理 ---
const keys = {};
window.addEventListener('keydown', (e) => {
  if (!isGameStarted || isGameOver || isGameClear) return;
  keys[e.code] = true;

  // 左右キーで旋回したときは、次にマウスを動かすまでマウス照準の上書きを一時解除
  if (e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    hasMouseMoved = false;
  }

  // ★ Pキー または Qキー でパンチ攻撃
  if (e.code === 'KeyP' || e.code === 'KeyQ') handleAttack();
  // ★ Kキー または Eキー でキック攻撃
  if (e.code === 'KeyK' || e.code === 'KeyE') handleKick();

  if (e.code === 'Space') {
    e.preventDefault();
    handleSpecialAttack();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousedown', (e) => {
  if (!isGameStarted || isGameOver || isGameClear) return;
  if (e.target.tagName === 'BUTTON') return;

  if (e.button === 0) {
    // 左クリック：パンチ攻撃
    handleAttack();
  } else if (e.button === 2) {
    // 右クリック：キック攻撃
    handleKick();
  }
});


function handleAttack() {
  player.attack(enemyManager, (isFinisher) => {
    sound.playPunchHit(isFinisher);
    hitStopTimer = isFinisher ? 0.08 : 0.03;
    cameraShake = isFinisher ? 0.5 : 0.2;
    comboCount++;
    comboTimer = 2.0;
    const comboEl = document.getElementById('combo');
    comboEl.innerText = `${comboCount} HIT!`;
    comboEl.style.opacity = 1;
  });
}

function handleKick() {
  player.kick(enemyManager, () => {
    sound.playKickHit();
    hitStopTimer = 0.07;
    cameraShake = 0.45;
    comboCount++;
    comboTimer = 2.0;
    const comboEl = document.getElementById('combo');
    comboEl.innerText = `${comboCount} HIT!`;
    comboEl.style.opacity = 1;
  });
}

function handleSpecialAttack() {
  player.specialAttack(enemyManager, () => {
    sound.playSpecial();
    hitStopTimer = 0.14;
    cameraShake = 1.1;
    comboCount += 5;
    comboTimer = 2.5;
    const comboEl = document.getElementById('combo');
    comboEl.innerText = `${comboCount} HIT!!`;
    comboEl.style.opacity = 1;
  });
}

// --- メインループ ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  // ゲームクリア時：① カメラが主人公の正面へ寄る -> ② 寄りきったらゆっくり勝利ポーズをとる
  if (isGameClear) {
    clearTimer += dt;

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(player.mesh.quaternion);
    const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(player.mesh.quaternion);

    const closeCamPos = player.mesh.position.clone()
      .addScaledVector(forward, 3.6)
      .addScaledVector(right, 1.1);
    closeCamPos.y = player.mesh.position.y + 1.55;

    // 1. カメラを主人公の正面へ滑らかに寄せる
    camera.position.lerp(closeCamPos, 0.12);
    camera.lookAt(
      player.mesh.position.x,
      player.mesh.position.y + 1.55,
      player.mesh.position.z
    );

    // 2. カメラが目標位置まで寄りきった後（または1.2秒経過後）からゆっくりポーズを開始
    const camDist = camera.position.distanceTo(closeCamPos);
    if (0.6 >= camDist || clearTimer >= 1.2) {
      player.updateVictoryPose(dt);
    }

    renderer.render(scene, camera);
    return;
  }

  // スタート前またはゲームオーバー時
  if (!isGameStarted || isGameOver) {
    titleCamAngle += dt * 0.4;
    camera.position.set(
      player.mesh.position.x + Math.sin(titleCamAngle) * 9,
      player.mesh.position.y + 5,
      player.mesh.position.z + Math.cos(titleCamAngle) * 9
    );
    camera.lookAt(player.mesh.position.x, player.mesh.position.y + 1.2, player.mesh.position.z);
    renderer.render(scene, camera);
    return;
  }

  if (hitStopTimer > 0) {
    hitStopTimer -= dt;
    renderer.render(scene, camera);
    return;
  }

  if (comboTimer > 0) {
    comboTimer -= dt;
    if (0 >= comboTimer) {
      comboCount = 0;
      document.getElementById('combo').style.opacity = 0;
    }
  }

  const targetPoint = updateMouseTarget();
  player.update(dt, keys, stage, targetPoint);

  stage.update(player.mesh.position);

  itemManager.update(dt, player, stage, () => {
    sound.playPickup();
  });

  prevHp = player.hp;

  enemyManager.update(dt, player, stage, () => {
    const damageTaken = Math.ceil(prevHp - player.hp);
    prevHp = player.hp;

    sound.playPlayerHurt();
    cameraShake = 0.65;
    showDamageFeedback(damageTaken);

    if (0 >= player.hp) {
      sound.playGameOver();
      showGameOver();
    }
  });

  enemyManager.resolvePlayerCollision(player.mesh.position, 0.55);
  stage.resolveCollision(player.mesh.position, 0.55);
  stage.wrapPosition(player.mesh.position);
  player.mesh.position.y = stage.getHeightAt(player.mesh.position.x, player.mesh.position.z);

  // ★ カメラ追従（ループ境界をまたいだ瞬間にカメラ位置も同じ差分だけスライドさせてガタつきを防止）
  const camDelta = stage.getDelta(player.mesh.position, camera.position);
  camera.position.x = player.mesh.position.x + camDelta.dx;
  camera.position.z = player.mesh.position.z + camDelta.dz;

  const targetCamPos = new THREE.Vector3(
    player.mesh.position.x,
    player.mesh.position.y + 12,
    player.mesh.position.z + 14
  );
  camera.position.lerp(targetCamPos, 0.1);

  if (cameraShake > 0) {
    camera.position.x += (Math.random() - 0.5) * cameraShake;
    camera.position.y += (Math.random() - 0.5) * cameraShake;
    cameraShake *= 0.85;
    if (0.02 > cameraShake) cameraShake = 0;
  }

  camera.lookAt(player.mesh.position.x, player.mesh.position.y + 1.2, player.mesh.position.z);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();