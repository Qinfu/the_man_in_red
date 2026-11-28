// --- ゲーム全体の設定パラメータ（バランス調整はここを変更） ---
const GAME_CONFIG = {
  worldSize: 200,      // 世界の大きさ（一周の距離・20の倍数）
  targetKoCount: 50,   // ゲームクリア目標撃破数（出現怪獣の総数）
  knifeMaxUses: 3      // ナイフ1本あたりの使用可能回数（命中ベース）
};

// --- シーン・カメラ・レンダラー ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// --- インスタンス生成 ---
const stage = new Stage(scene, GAME_CONFIG.worldSize);
const player = new Player(scene);
player.mesh.position.y = stage.getHeightAt(0, 0);

const itemManager = new ItemManager(scene, GAME_CONFIG.knifeMaxUses);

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

document.getElementById('target-ko-count').innerText = GAME_CONFIG.targetKoCount;
document.getElementById('clear-target-ko').innerText = GAME_CONFIG.targetKoCount;

const enemyManager = new EnemyManager(scene, () => {
  if (isGameClear || isGameOver) return;
  koCount++;
  document.getElementById('ko-count').innerText = koCount;
  player.addSp(15);
  sound.playEnemyKo();

  if (koCount >= GAME_CONFIG.targetKoCount) {
    showGameClear();
  }
}, GAME_CONFIG.targetKoCount);

function spawnInitialEntities() {
  itemManager.spawnKnife(player.mesh.position, stage);
  enemyManager.spawnKaiju(player.mesh.position, stage);
  enemyManager.spawnKaiju(player.mesh.position, stage);
}
spawnInitialEntities();

// --- マウス照準 ---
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
  return raycaster.ray.intersectPlane(aimPlane, mouseTarget) ? mouseTarget : null;
}

// --- 演出・UI更新ヘルパー ---
function registerHitFeedback(hitStop, shake, addCombo, suffix = 'HIT!') {
  hitStopTimer = hitStop;
  cameraShake = shake;
  comboCount += addCombo;
  comboTimer = addCombo > 1 ? 2.5 : 2.0;
  const comboEl = document.getElementById('combo');
  comboEl.innerText = `${comboCount} ${suffix}`;
  comboEl.style.opacity = 1;
}

function showDamageFeedback(damageAmount) {
  const flashEl = document.getElementById('damage-flash');
  flashEl.style.opacity = 1;
  setTimeout(() => { flashEl.style.opacity = 0; }, 150);

  const headPos = player.mesh.position.clone();
  headPos.y += 2.3;
  headPos.project(camera);

  const popup = document.createElement('div');
  popup.className = 'damage-popup';
  popup.innerText = `-${damageAmount}`;
  popup.style.left = `${(headPos.x * 0.5 + 0.5) * window.innerWidth}px`;
  popup.style.top = `${(-headPos.y * 0.5 + 0.5) * window.innerHeight}px`;
  document.body.appendChild(popup);
  setTimeout(() => popup.remove(), 700);
}

function showGameOver() {
  isGameOver = true;
  sound.playGameOver();
  document.getElementById('final-ko-count').innerText = koCount;
  document.getElementById('gameover-screen').style.display = 'flex';
  document.getElementById('combo').style.opacity = 0;
}

function showGameClear() {
  isGameClear = true;
  clearTimer = hitStopTimer = cameraShake = 0;
  sound.playVictory();
  enemyManager.reset();
  itemManager.reset();
  player.prepareVictoryPose();

  document.getElementById('combo').style.opacity = 0;
  document.getElementById('knife-status').style.display = 'none';
  document.getElementById('clear-screen').style.display = 'flex';
}

function retryGame() {
  isGameOver = isGameClear = false;
  clearTimer = koCount = comboCount = comboTimer = hitStopTimer = cameraShake = 0;
  prevHp = 100;
  sound.stopAllBgm();

  for (const code in keys) keys[code] = false;

  document.getElementById('ko-count').innerText = '0';
  document.getElementById('combo').style.opacity = 0;
  document.getElementById('gameover-screen').style.display = 'none';
  document.getElementById('clear-screen').style.display = 'none';

  player.reset(stage);
  stage.update(player.mesh.position);
  itemManager.reset();
  enemyManager.reset();
  spawnInitialEntities();

  sound.playBgm('normal');
  clock.getDelta();
}

// --- ボタン・入力イベント ---
document.getElementById('start-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  sound.init();
  sound.playBgm('normal');
  document.getElementById('start-screen').style.display = 'none';
  isGameStarted = true;
  clock.getDelta();
});

document.getElementById('retry-btn').addEventListener('click', (e) => { e.stopPropagation(); retryGame(); });
document.getElementById('clear-retry-btn').addEventListener('click', (e) => { e.stopPropagation(); retryGame(); });

const controlsPanel = document.getElementById('controls');
const toggleControlsBtn = document.getElementById('toggle-controls-btn');
if (controlsPanel && toggleControlsBtn) {
  toggleControlsBtn.addEventListener('mousedown', (e) => e.stopPropagation());
  toggleControlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isMinimized = controlsPanel.classList.toggle('minimized');
    toggleControlsBtn.innerText = isMinimized ? '▼ 開く' : '▲ 閉じる';
  });
}

const keys = {};
window.addEventListener('keydown', (e) => {
  if (!isGameStarted || isGameOver || isGameClear) return;
  keys[e.code] = true;

  if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    hasMouseMoved = false;
  }
  if (e.code === 'KeyP' || e.code === 'KeyQ') handleAttack();
  if (e.code === 'KeyK' || e.code === 'KeyE') handleKick();
  if (e.code === 'Space') {
    e.preventDefault();
    handleSpecialAttack();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousedown', (e) => {
  if (!isGameStarted || isGameOver || isGameClear || e.target.tagName === 'BUTTON') return;
  if (e.button === 0) handleAttack();
  if (e.button === 2) handleKick();
});

function handleAttack() {
  player.attack(enemyManager, (isHeavy) => {
    sound.playPunchHit(isHeavy);
    registerHitFeedback(isHeavy ? 0.08 : 0.03, isHeavy ? 0.5 : 0.2, 1);
  });
}

function handleKick() {
  player.kick(enemyManager, () => {
    sound.playKickHit();
    registerHitFeedback(0.07, 0.45, 1);
  });
}

function handleSpecialAttack() {
  player.specialAttack(enemyManager, () => {
    sound.playSpecial();
    registerHitFeedback(0.14, 1.1, 5, 'HIT!!');
  });
}

// --- メインループ ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (isGameClear) {
    clearTimer += dt;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(player.mesh.quaternion);
    const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(player.mesh.quaternion);
    const closeCamPos = player.mesh.position.clone()
      .addScaledVector(forward, 3.6)
      .addScaledVector(right, 1.1);
    closeCamPos.y = player.mesh.position.y + 1.55;

    camera.position.lerp(closeCamPos, 0.12);
    camera.lookAt(player.mesh.position.x, player.mesh.position.y + 1.55, player.mesh.position.z);

    if (0.6 >= camera.position.distanceTo(closeCamPos) || clearTimer >= 1.2) {
      player.updateVictoryPose(dt);
    }
    renderer.render(scene, camera);
    return;
  }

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

  player.update(dt, keys, stage, updateMouseTarget());
  stage.update(player.mesh.position);
  itemManager.update(dt, player, stage, () => sound.playPickup());

  prevHp = player.hp;
  enemyManager.update(dt, player, stage, () => {
    const damageTaken = Math.ceil(prevHp - player.hp);
    prevHp = player.hp;
    sound.playPlayerHurt();
    cameraShake = 0.65;
    showDamageFeedback(damageTaken);
    if (0 >= player.hp) showGameOver();
  });

  enemyManager.resolvePlayerCollision(player.mesh.position, 0.55);
  stage.resolveCollision(player.mesh.position, 0.55);
  stage.wrapPosition(player.mesh.position);
  player.mesh.position.y = stage.getHeightAt(player.mesh.position.x, player.mesh.position.z);

  const camDelta = stage.getDelta(player.mesh.position, camera.position);
  camera.position.x = player.mesh.position.x + camDelta.dx;
  camera.position.z = player.mesh.position.z + camDelta.dz;

  const targetCamPos = new THREE.Vector3(player.mesh.position.x, player.mesh.position.y + 12, player.mesh.position.z + 14);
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