class Player {
  constructor(scene) {
    this.scene = scene;
    this.hp = 100;
    this.sp = 0;
    this.speed = 10;
    this.turnSpeed = 3.8;

    this.attackCooldown = 0;
    this.attackAnimTimer = 0;
    this.attackType = 'none';
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.walkCycle = 0;

    this.hurtTimer = 0;
    this.invincibleTimer = 0;
    this.knockbackVx = 0;
    this.knockbackVz = 0;
    this.noDamageTimer = 0;
    this.knifeUses = 0;
    this.victoryPoseProgress = 0;

    this.parts = this.createMesh();
    this.mesh = this.parts.root;
    this.scene.add(this.mesh);
  }

  createMesh() {
    const root = new THREE.Group();
    const armorMat = new THREE.MeshStandardMaterial({ color: 0xff2244, roughness: 0.3, metalness: 0.4 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.35, metalness: 0.1 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffee00 });

    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.0;
    root.add(torsoGroup);

    // 胴体（胸元の高い位置にコンパクトな銀色のV字エリア＋ベルト）
    const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.45), armorMat);
    chestBase.position.y = 0.42;
    chestBase.castShadow = true;

    const chestTopSilver = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.46), silverMat);
    chestTopSilver.position.y = 0.795;
    chestTopSilver.castShadow = true;

    const vPlateGeo = new THREE.BoxGeometry(0.36, 0.12, 0.47);
    const vPlateLeft = new THREE.Mesh(vPlateGeo, silverMat);
    vPlateLeft.position.set(0.13, 0.71, 0);
    vPlateLeft.rotation.z = 0.42;

    const vPlateRight = new THREE.Mesh(vPlateGeo, silverMat);
    vPlateRight.position.set(-0.13, 0.71, 0);
    vPlateRight.rotation.z = -0.42;

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.12, 0.47), silverMat);
    belt.position.y = 0.06;

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.49), goldMat);
    buckle.position.y = 0.06;

    torsoGroup.add(chestBase, chestTopSilver, vPlateLeft, vPlateRight, belt, buckle);

    // 頭部（目から下と丸い耳＋短いアンテナが銀色）
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.95;
    torsoGroup.add(headGroup);

    const headUpper = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.48), armorMat);
    headUpper.position.y = 0.35;
    headUpper.castShadow = true;

    const headLower = new THREE.Mesh(new THREE.BoxGeometry(0.452, 0.22, 0.482), silverMat);
    headLower.position.y = 0.11;
    headLower.castShadow = true;
    headGroup.add(headUpper, headLower);

    const earGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16);
    earGeo.rotateZ(Math.PI / 2);
    const antennaGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.24, 8);
    const eyeGeo = new THREE.SphereGeometry(0.075, 16, 16);
    eyeGeo.scale(1.35, 0.8, 0.5);

    [1, -1].forEach((side) => {
      const ear = new THREE.Mesh(earGeo, silverMat);
      ear.position.set(0.24 * side, 0.24, 0);
      ear.castShadow = true;

      const antenna = new THREE.Mesh(antennaGeo, silverMat);
      antenna.position.set(0.255 * side, 0.41, 0);
      antenna.castShadow = true;

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.115 * side, 0.26, 0.23);
      eye.rotation.z = 0.25 * side;

      headGroup.add(ear, antenna, eye);
    });

    // 腕パーツ生成ヘルパー
    const createArm = (xPos) => {
      const pivot = new THREE.Group();
      pivot.position.set(xPos, 0.78, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.24), armorMat);
      arm.position.y = -0.28;
      arm.castShadow = true;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), silverMat);
      fist.position.y = -0.65;
      pivot.add(arm, fist);
      torsoGroup.add(pivot);
      return pivot;
    };

    const leftArmPivot = createArm(0.52);
    const rightArmPivot = createArm(-0.52);

    // 右手装備ナイフ（純白ブレード）
    const handKnife = new THREE.Group();
    const knifeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.95), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    knifeBlade.position.set(0, 0, 0.55);
    const knifeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.08), goldMat);
    knifeGuard.position.set(0, 0, 0.08);
    handKnife.add(knifeBlade, knifeGuard);
    handKnife.position.set(0, -0.65, 0.15);
    handKnife.visible = false;
    rightArmPivot.add(handKnife);

    // 必殺技用の赤い両刃長槍
    const ultimateSpear = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 11.4, 12),
      new THREE.MeshStandardMaterial({ color: 0xaa0011, metalness: 0.7, roughness: 0.25 })
    );
    shaft.rotation.z = Math.PI / 2;

    const tipGeo = new THREE.ConeGeometry(0.14, 1.8, 8);
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xff1133 });
    const tipRight = new THREE.Mesh(tipGeo, tipMat);
    tipRight.rotation.z = -Math.PI / 2;
    tipRight.position.x = 6.5;

    const tipLeft = new THREE.Mesh(tipGeo, tipMat);
    tipLeft.rotation.z = Math.PI / 2;
    tipLeft.position.x = -6.5;

    const spearAura = new THREE.Mesh(
      new THREE.BoxGeometry(14.4, 0.16, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.45 })
    );

    ultimateSpear.add(shaft, tipRight, tipLeft, spearAura);
    ultimateSpear.position.set(0, 0.45, 0.65);
    ultimateSpear.visible = false;
    torsoGroup.add(ultimateSpear);

    // 脚パーツ生成ヘルパー
    const createLeg = (xPos) => {
      const pivot = new THREE.Group();
      pivot.position.set(xPos, 1.0, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 0.3), armorMat);
      leg.position.y = -0.4;
      leg.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.36), silverMat);
      boot.position.set(0, -0.88, 0.03);
      pivot.add(leg, boot);
      root.add(pivot);
      return pivot;
    };

    const leftLegPivot = createLeg(0.2);
    const rightLegPivot = createLeg(-0.2);

    // 衝撃波エフェクト
    const slashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0 });
    const slashEffect = new THREE.Mesh(new THREE.RingGeometry(0.6, 3.2, 32), slashMat);
    slashEffect.rotation.x = -Math.PI / 2;
    slashEffect.position.y = 1.1;
    root.add(slashEffect);

    return {
      root, torsoGroup, headGroup, leftArmPivot, rightArmPivot,
      leftLegPivot, rightLegPivot, slashEffect, slashMat,
      armorMat, ultimateSpear, handKnife
    };
  }

  addSp(amount) {
    this.sp = Math.max(0, Math.min(100, this.sp + amount));
    document.getElementById('sp-bar').style.width = `${this.sp}%`;
    document.getElementById('sp-text').innerText = Math.floor(this.sp);
    document.getElementById('sp-ready').style.opacity = this.sp >= 100 ? 1 : 0;
  }

  updateHpUI() {
    document.getElementById('hp-count').innerText = Math.ceil(this.hp);
    const hpBar = document.getElementById('hp-bar');
    hpBar.style.width = `${this.hp}%`;
    hpBar.style.background = 30 >= this.hp
      ? 'linear-gradient(90deg, #e74c3c, #c0392b)'
      : (60 >= this.hp ? 'linear-gradient(90deg, #f39c12, #f1c40f)' : 'linear-gradient(90deg, #2ecc71, #a3cb38)');
  }

  updateKnifeUI() {
    const statusEl = document.getElementById('knife-status');
    const usesEl = document.getElementById('knife-uses');
    if (this.knifeUses > 0) {
      this.parts.handKnife.visible = true;
      if (statusEl) statusEl.style.display = 'block';
      if (usesEl) usesEl.innerText = this.knifeUses;
    } else {
      this.parts.handKnife.visible = false;
      if (statusEl) statusEl.style.display = 'none';
    }
  }

  equipKnife(uses = 3) {
    this.knifeUses = uses;
    this.updateKnifeUI();
  }

  attack(enemyManager, onHitCallback) {
    if (this.attackCooldown > 0 || this.hurtTimer > 0) return;

    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.0;
    this.attackCooldown = this.comboStep === 3 ? 0.45 : 0.20;
    this.attackAnimTimer = 0.20;
    this.attackType = 'punch';

    const hasKnife = this.knifeUses > 0;
    const isFinisher = this.comboStep === 3;
    sound.playSwing(isFinisher || hasKnife);

    this.parts.slashEffect.scale.setScalar(isFinisher ? 1.5 : (hasKnife ? 1.15 : 0.8));
    this.parts.slashMat.color.setHex(hasKnife ? 0x00ffff : (isFinisher ? 0xffaa00 : 0xffffff));
    this.parts.slashMat.opacity = 0.85;

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
    this.mesh.position.addScaledVector(forward, isFinisher ? 1.4 : 0.7);

    const attackMode = hasKnife
      ? (isFinisher ? 'knife_finisher' : 'knife')
      : (isFinisher ? 'finisher' : 'punch');

    if (enemyManager.checkAttackHit(this.mesh.position, forward, attackMode)) {
      this.addSp(isFinisher ? 18 : 10);
      if (onHitCallback) onHitCallback(isFinisher || hasKnife);

      if (hasKnife) {
        this.knifeUses = Math.max(0, this.knifeUses - 1);
        this.updateKnifeUI();
      }
    }
  }

  kick(enemyManager, onHitCallback) {
    if (this.attackCooldown > 0 || this.hurtTimer > 0) return;

    this.comboStep = 0;
    this.attackCooldown = 0.38;
    this.attackAnimTimer = 0.28;
    this.attackType = 'kick';
    sound.playSwing(true);

    this.parts.slashEffect.scale.setScalar(1.35);
    this.parts.slashMat.color.setHex(0x00ffff);
    this.parts.slashMat.opacity = 0.9;

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
    this.mesh.position.addScaledVector(forward, 1.3);

    if (enemyManager.checkAttackHit(this.mesh.position, forward, 'kick')) {
      this.addSp(16);
      if (onHitCallback) onHitCallback(true);
    }
  }

  specialAttack(enemyManager, onHitCallback) {
    if (100 > this.sp || this.attackCooldown > 0) return;

    this.sp = 0;
    this.addSp(0);
    this.hurtTimer = 0;
    this.specialDuration = 0.55;
    this.attackCooldown = 0.7;
    this.attackAnimTimer = this.specialDuration;
    this.attackType = 'special';
    this.parts.ultimateSpear.visible = true;
    this.parts.slashEffect.scale.setScalar(2.6);
    this.parts.slashMat.color.setHex(0xff1133);
    this.parts.slashMat.opacity = 0.95;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
    this.mesh.position.addScaledVector(forward, 1.5);
    enemyManager.checkAttackHit(this.mesh.position, forward, 'ultimate');
    if (onHitCallback) onHitCallback(true);
  }

  takeDamage(amount) {
    if (this.invincibleTimer > 0 || this.attackType === 'special') return false;
    this.hp = Math.max(0, this.hp - amount);
    this.updateHpUI();
    this.noDamageTimer = 0;
    this.hurtTimer = 0.25;
    this.invincibleTimer = 0.65;
    this.attackAnimTimer = 0;
    this.parts.armorMat.emissive.setHex(0xffffff);
    setTimeout(() => { if (this.parts.armorMat) this.parts.armorMat.emissive.setHex(0x000000); }, 120);
    const backward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.mesh.quaternion);
    this.knockbackVx = backward.x * 12;
    this.knockbackVz = backward.z * 12;
    return true;
  }

  update(dt, keys, stage, mouseTarget) {
    if (this.parts.slashMat.opacity > 0) this.parts.slashMat.opacity -= dt * 3.5;
    this.noDamageTimer += dt;
    if (this.noDamageTimer >= 4.0) {
      if (100 > this.hp && this.hp > 0) {
        this.hp = Math.min(100, this.hp + 8 * dt);
        this.updateHpUI();
      }
      if (this.sp > 0) this.addSp(-6 * dt);
    }
    if (this.invincibleTimer > 0) {
      this.invincibleTimer -= dt;
      this.mesh.visible = Math.floor(this.invincibleTimer * 25) % 2 === 0;
      if (0 >= this.invincibleTimer) this.mesh.visible = true;
    }
    if (Math.abs(this.knockbackVx) > 0.05 || Math.abs(this.knockbackVz) > 0.05) {
      this.mesh.position.x += this.knockbackVx * dt;
      this.mesh.position.z += this.knockbackVz * dt;
      this.knockbackVx *= 0.82;
      this.knockbackVz *= 0.82;
    }
    const forwardInput = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    const turnInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (0 >= this.comboResetTimer) this.comboStep = 0;
    }
    if (turnInput !== 0 && 0 >= this.hurtTimer) {
      this.mesh.rotation.y += turnInput * this.turnSpeed * dt;
    } else if (mouseTarget && 0 >= this.hurtTimer) {
      const dx = mouseTarget.x - this.mesh.position.x;
      const dz = mouseTarget.z - this.mesh.position.z;
      if (dx * dx + dz * dz > 0.01) this.mesh.rotation.y = Math.atan2(dx, dz);
    }
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
    const isMoving = forwardInput !== 0 && 0 >= this.hurtTimer;
    if (isMoving) {
      this.mesh.position.addScaledVector(forward, forwardInput * this.speed * dt);
      this.walkCycle += dt * 14;
    } else {
      this.walkCycle = 0;
    }
    this.updateAnimation(dt, isMoving);
    if (stage) {
      stage.resolveCollision(this.mesh.position, 0.55);
      stage.wrapPosition(this.mesh.position);
      this.mesh.position.y = stage.getHeightAt(this.mesh.position.x, this.mesh.position.z);
    }
  }

  updateAnimation(dt, isMoving) {
    const p = this.parts;
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      p.torsoGroup.rotation.set(-0.65, 0, 0.2);
      p.leftArmPivot.rotation.set(-1.2, 0, 0.6);
      p.rightArmPivot.rotation.set(-1.2, 0, -0.6);
      p.leftLegPivot.rotation.set(-0.3, 0, 0);
      p.rightLegPivot.rotation.set(0.2, 0, 0);
    } else if (this.attackAnimTimer > 0) {
      this.attackAnimTimer -= dt;
      if (this.attackType === 'special') {
        const progress = 1 - Math.max(0, this.attackAnimTimer / (this.specialDuration || 0.55));
        p.torsoGroup.rotation.set(0, progress * Math.PI * 2, 0);
        p.leftArmPivot.rotation.set(-1.35, 0, -0.35);
        p.rightArmPivot.rotation.set(-1.35, 0, 0.35);
        p.leftLegPivot.rotation.set(-0.25, 0, 0.2);
        p.rightLegPivot.rotation.set(0.25, 0, -0.2);
      } else if (this.attackType === 'kick') {
        p.torsoGroup.rotation.set(-0.45, 0.5, -0.2);
        p.rightLegPivot.rotation.set(-1.85, 0, -0.25);
        p.leftLegPivot.rotation.set(0.25, 0, 0);
        p.rightArmPivot.rotation.set(0.6, 0, -0.5);
        p.leftArmPivot.rotation.set(-0.8, 0, 0.4);
      } else if (this.comboStep === 1) {
        p.torsoGroup.rotation.y = 0.7;
        p.rightArmPivot.rotation.set(-1.55, 0, -0.2);
        p.leftArmPivot.rotation.set(0.4, 0, 0);
      } else if (this.comboStep === 2) {
        p.torsoGroup.rotation.y = -0.7;
        p.leftArmPivot.rotation.set(-1.55, 0, 0.4);
        p.rightArmPivot.rotation.set(0.4, 0, 0);
      } else {
        p.torsoGroup.rotation.x = 0.4;
        p.rightArmPivot.rotation.set(-1.7, 0, 0.2);
        p.leftArmPivot.rotation.set(-1.7, 0, -0.2);
      }
    } else {
      this.attackType = 'none';
      p.ultimateSpear.visible = false;
      p.torsoGroup.rotation.set(0, 0, 0);
      const swing = isMoving ? Math.sin(this.walkCycle) * 0.8 : 0;
      p.leftLegPivot.rotation.set(swing, 0, 0);
      p.rightLegPivot.rotation.set(-swing, 0, 0);
      p.leftArmPivot.rotation.set(-swing * 0.6 - 0.5, 0, 0);
      p.rightArmPivot.rotation.set(swing * 0.6 - 0.5, 0, 0);
      p.torsoGroup.position.y = 1.0 + (isMoving ? Math.abs(Math.sin(this.walkCycle)) * 0.1 : 0);
    }
  }

  prepareVictoryPose() {
    this.hurtTimer = this.invincibleTimer = this.attackAnimTimer = 0;
    this.attackType = 'none';
    this.mesh.visible = true;
    this.knifeUses = 0;
    this.updateKnifeUI();
    const p = this.parts;
    p.ultimateSpear.visible = false;
    p.slashMat.opacity = 0;
    p.torsoGroup.position.y = 1.0;
    p.torsoGroup.rotation.set(0, 0, 0);
    p.headGroup.rotation.set(0, 0, 0);
    p.rightArmPivot.rotation.set(0, 0, 0);
    p.leftArmPivot.rotation.set(0, 0, 0);
    p.leftLegPivot.rotation.set(0, 0, 0.08);
    p.rightLegPivot.rotation.set(0, 0, -0.08);
    this.victoryPoseProgress = 0;
  }

  updateVictoryPose(dt) {
    if (1 > this.victoryPoseProgress) {
      this.victoryPoseProgress = Math.min(1, this.victoryPoseProgress + dt);
    }
    const t = this.victoryPoseProgress;
    const ease = t * t * (3 - 2 * t);
    const p = this.parts;
    p.torsoGroup.rotation.set(-0.08 * ease, 0, 0);
    p.headGroup.rotation.set(-0.28 * ease, 0, 0);
    p.rightArmPivot.rotation.set(-2.95 * ease, 0, -0.15 * ease);
    p.leftArmPivot.rotation.set(0.15 * ease, 0, 0.22 * ease);
  }

  reset(stage) {
    this.hp = 100;
    this.sp = 0;
    this.attackCooldown = this.attackAnimTimer = 0;
    this.attackType = 'none';
    this.comboStep = this.comboResetTimer = this.walkCycle = 0;
    this.hurtTimer = this.invincibleTimer = this.knockbackVx = this.knockbackVz = this.noDamageTimer = 0;
    this.knifeUses = 0;
    this.victoryPoseProgress = 0;
    this.updateKnifeUI();
    this.updateHpUI();
    this.addSp(0);
    this.mesh.visible = true;
    this.mesh.position.set(0, stage ? stage.getHeightAt(0, 0) : 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    const p = this.parts;
    p.ultimateSpear.visible = false;
    p.slashMat.opacity = 0;
    p.torsoGroup.rotation.set(0, 0, 0);
    p.headGroup.rotation.set(0, 0, 0);
    p.leftArmPivot.rotation.set(0, 0, 0);
    p.rightArmPivot.rotation.set(0, 0, 0);
    p.leftLegPivot.rotation.set(0, 0, 0);
    p.rightLegPivot.rotation.set(0, 0, 0);
    p.armorMat.emissive.setHex(0x000000);
  }
  
}