class ItemManager {
  constructor(scene, knifeUses = 3) {
    this.scene = scene;
    this.items = [];
    this.MAX_ITEMS = 1;
    this.spawnTimer = 4.0;
    this.knifeUses = knifeUses;
    this.wasHoldingKnife = false;
  }

  createKnifeMesh() {
    const root = new THREE.Group();
    const knifeGroup = new THREE.Group();

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.95, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    blade.position.y = 0.55;
    blade.castShadow = true;

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2 })
    );
    guard.position.y = 0.05;

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 })
    );
    grip.position.y = -0.2;

    knifeGroup.add(blade, guard, grip);
    knifeGroup.rotation.z = 0.4;
    knifeGroup.position.y = 1.1;

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.15;

    root.add(knifeGroup, ring);
    return { root, knifeGroup, ringMat };
  }

  spawnKnife(playerPos, stage) {
    if (this.items.length >= this.MAX_ITEMS) return;

    const parts = this.createKnifeMesh();
    const angle = Math.random() * Math.PI * 2;
    const dist = 7 + Math.random() * 8;
    const pos = new THREE.Vector3(
      playerPos.x + Math.cos(angle) * dist,
      0,
      playerPos.z + Math.sin(angle) * dist
    );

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
    if (this.wasHoldingKnife && !isHoldingKnife) {
      this.spawnTimer = 4.0;
    }
    this.wasHoldingKnife = isHoldingKnife;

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

      item.knifeGroup.rotation.y += dt * 3.0;
      item.knifeGroup.position.y = 1.1 + Math.sin(item.animTime * 4) * 0.18;
      item.ringMat.opacity = 0.5 + Math.sin(item.animTime * 6) * 0.3;

      const delta = stage
        ? stage.getDelta(player.mesh.position, item.worldPos)
        : { dx: item.worldPos.x - player.mesh.position.x, dz: item.worldPos.z - player.mesh.position.z };

      item.mesh.position.x = player.mesh.position.x + delta.dx;
      item.mesh.position.z = player.mesh.position.z + delta.dz;
      item.mesh.position.y = stage ? stage.getHeightAt(item.mesh.position.x, item.mesh.position.z) : 0;

      if (1.6 >= Math.hypot(delta.dx, delta.dz)) {
        this.scene.remove(item.mesh);
        this.items.splice(i, 1);
        player.equipKnife(this.knifeUses);
        this.wasHoldingKnife = true;
        if (onPickupCallback) onPickupCallback();
      }
    }
  }

  reset() {
    this.items.forEach(item => this.scene.remove(item.mesh));
    this.items = [];
    this.spawnTimer = 4.0;
    this.wasHoldingKnife = false;
  }
}
