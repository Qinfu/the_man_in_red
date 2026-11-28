class ItemManager {
  constructor(scene, knifeUses = 3) {
    this.scene = scene;
    this.items = [];
    this.MAX_ITEMS = 1;           // フィールドに同時に落ちているナイフの最大数
    this.spawnTimer = 4.0;        // 次のナイフが出現するまでの待ち時間（秒）
    this.knifeUses = knifeUses;   // ナイフ1本あたりの使用可能回数
    this.wasHoldingKnife = false; // 前フレームでナイフを持っていたかどうかの記録
  }

  // ナイフアイテムの3Dモデルを生成（ブレードは純白）
  createKnifeMesh() {
    const root = new THREE.Group();

    const knifeGroup = new THREE.Group();
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2 });

    // 刃（ブレード）
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.28), bladeMat);
    blade.position.y = 0.55;
    blade.castShadow = true;
    knifeGroup.add(blade);

    // 鍔（ガード）
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.44), guardMat);
    guard.position.y = 0.05;
    knifeGroup.add(guard);

    // 柄（グリップ）
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.42, 8), gripMat);
    grip.position.y = -0.2;
    knifeGroup.add(grip);

    // 斜めに傾けて浮遊させる
    knifeGroup.rotation.z = 0.4;
    knifeGroup.position.y = 1.1;
    root.add(knifeGroup);

    // 足元の光るサークル（見つけやすくする目印）
    const ringGeo = new THREE.RingGeometry(0.55, 0.85, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.15;
    root.add(ring);

    return { root, knifeGroup, ringMat };
  }

  // プレイヤー周辺（画面内で見つけやすい 7m〜15m の範囲）にナイフを出現させる
  spawnKnife(playerPos, stage) {
    if (this.items.length >= this.MAX_ITEMS) return;

    const parts = this.createKnifeMesh();
    const angle = Math.random() * Math.PI * 2;
    const dist = 7 + Math.random() * 8; // 画面に映りやすい距離（7m〜15m）に出現

    const x = playerPos.x + Math.cos(angle) * dist;
    const z = playerPos.z + Math.sin(angle) * dist;

    const pos = new THREE.Vector3(x, 0, z);
    if (stage) {
      stage.wrapPosition(pos);
      stage.resolveCollision(pos, 1.0);
      stage.wrapPosition(pos);
      pos.y = stage.getHeightAt(pos.x, pos.z);
    }

    parts.root.position.copy(pos);
    this.scene.add(parts.root);

    this.items.push({
      mesh: parts.root,
      knifeGroup: parts.knifeGroup,
      ringMat: parts.ringMat,
      worldPos: pos.clone(),
      animTime: Math.random() * 10
    });
  }

  update(dt, player, stage, onPickupCallback) {
    const isHoldingKnife = player.knifeUses > 0;

    // ★ ナイフを使い切った（手持ちが0になった）瞬間に、次の出現タイマーを 4.0秒 にセット
    if (this.wasHoldingKnife && !isHoldingKnife) {
      this.spawnTimer = 4.0;
    }
    this.wasHoldingKnife = isHoldingKnife;

    // フィールドにナイフが落ちておらず、かつプレイヤーがナイフを未所持の間だけカウントダウン
    if (this.MAX_ITEMS > this.items.length && !isHoldingKnife) {
      this.spawnTimer -= dt;
      if (0 >= this.spawnTimer) {
        this.spawnKnife(player.mesh.position, stage);
        this.spawnTimer = 5.0;
      }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.animTime += dt;

      // クルクル回転＆上下にフワフワ浮遊するアニメーション
      item.knifeGroup.rotation.y += dt * 3.0;
      item.knifeGroup.position.y = 1.1 + Math.sin(item.animTime * 4) * 0.18;
      item.ringMat.opacity = 0.5 + Math.sin(item.animTime * 6) * 0.3;

      // ループ境界をまたいだ最短距離を計算し、プレイヤーの視界内の正しい位置に描画
      const delta = stage
        ? stage.getDelta(player.mesh.position, item.worldPos)
        : { dx: item.worldPos.x - player.mesh.position.x, dz: item.worldPos.z - player.mesh.position.z };
      const dist = Math.hypot(delta.dx, delta.dz);

      item.mesh.position.x = player.mesh.position.x + delta.dx;
      item.mesh.position.z = player.mesh.position.z + delta.dz;
      item.mesh.position.y = stage ? stage.getHeightAt(item.mesh.position.x, item.mesh.position.z) : 0;

      // プレイヤーが近づいたら取得（半径 1.6m 以内）
      if (1.6 >= dist) {
        this.scene.remove(item.mesh);
        this.items.splice(i, 1);

        player.equipKnife(this.knifeUses);
        this.wasHoldingKnife = true;
        if (onPickupCallback) onPickupCallback();
      }
    }
  }

  reset() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      this.scene.remove(this.items[i].mesh);
    }
    this.items = [];
    this.spawnTimer = 4.0;
    this.wasHoldingKnife = false;
  }
}
