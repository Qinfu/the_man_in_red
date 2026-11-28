class Player {

  constructor(scene) {
    this.scene = scene;
    this.hp = 100;
    this.sp = 0;
    this.speed = 10;
    this.attackCooldown = 0;
    this.attackAnimTimer = 0;
    this.attackType = 'none'; // 'punch', 'kick', 'special'
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.walkCycle = 0;

    // 被弾リアクション用の状態
    this.hurtTimer = 0;
    this.invincibleTimer = 0;
    this.knockbackVx = 0;
    this.knockbackVz = 0;

    // 非被弾タイマー（4秒間攻撃を受けないとHP回復＆SP減少が発動）
    this.noDamageTimer = 0;

    // ★ ナイフパワーアップ残り使用回数（0 = 未装備）
    this.knifeUses = 0;

    // 勝利ポーズ進行度（0.0 -> 1.0）
    this.victoryPoseProgress = 0;

    this.parts = this.createMesh();
    this.mesh = this.parts.root;
    this.scene.add(this.mesh);
  }

  createMesh() {
    const root = new THREE.Group();

    // 赤いスーツ用基本マテリアル
    const armorMat = new THREE.MeshStandardMaterial({ color: 0xff2244, roughness: 0.3, metalness: 0.4 });

    // 白に近い明るい銀色（オフホワイトシルバー）マテリアル
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xf8f9fa,
      roughness: 0.35,
      metalness: 0.1
    });

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffee00 }); // 発光する黄色

    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.0;
    root.add(torsoGroup);

    // --- 胴体（胸元の高い位置にコンパクトな銀色のV字エリア） ---
    const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.45), armorMat);
    chestBase.position.y = 0.42;
    chestBase.castShadow = true;
    torsoGroup.add(chestBase);

    const chestTopSilver = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.46), silverMat);
    chestTopSilver.position.y = 0.795;
    chestTopSilver.castShadow = true;
    torsoGroup.add(chestTopSilver);

    const vPlateGeo = new THREE.BoxGeometry(0.36, 0.12, 0.47);
    const vPlateLeft = new THREE.Mesh(vPlateGeo, silverMat);
    vPlateLeft.position.set(0.13, 0.71, 0);
    vPlateLeft.rotation.z = 0.42;
    torsoGroup.add(vPlateLeft);

    const vPlateRight = new THREE.Mesh(vPlateGeo, silverMat);
    vPlateRight.position.set(-0.13, 0.71, 0);
    vPlateRight.rotation.z = -0.42;
    torsoGroup.add(vPlateRight);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.12, 0.47), silverMat);
    belt.position.y = 0.06;
    torsoGroup.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.15, 0.49),
      new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.25 })
    );
    buckle.position.y = 0.06;
    torsoGroup.add(buckle);

    // --- 頭部（目から下と丸い耳＋短いアンテナが銀色） ---
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.95;
    torsoGroup.add(headGroup);

    const headUpper = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.48), armorMat);
    headUpper.position.y = 0.35;
    headUpper.castShadow = true;
    headGroup.add(headUpper);

    const headLower = new THREE.Mesh(new THREE.BoxGeometry(0.452, 0.22, 0.482), silverMat);
    headLower.position.y = 0.11;
    headLower.castShadow = true;
    headGroup.add(headLower);

    // 顔の左右に丸い耳
    const earGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16);
    earGeo.rotateZ(Math.PI / 2);

    const leftEar = new THREE.Mesh(earGeo, silverMat);
    leftEar.position.set(0.24, 0.24, 0);
    leftEar.castShadow = true;
    headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, silverMat);
    rightEar.position.set(-0.24, 0.24, 0);
    rightEar.castShadow = true;
    headGroup.add(rightEar);

    // ★ 左右の耳の上に縦に短いアンテナを追加
    const antennaGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.24, 8);

    const leftAntenna = new THREE.Mesh(antennaGeo, silverMat);
    leftAntenna.position.set(0.255, 0.41, 0); // 左耳の上部から垂直に伸びる
    leftAntenna.castShadow = true;
    headGroup.add(leftAntenna);

    const rightAntenna = new THREE.Mesh(antennaGeo, silverMat);
    rightAntenna.position.set(-0.255, 0.41, 0); // 右耳の上部から垂直に伸びる
    rightAntenna.castShadow = true;
    headGroup.add(rightAntenna);

    // 横長の楕円・少し斜めに傾けた黄色い2つの目
    const eyeGeo = new THREE.SphereGeometry(0.075, 16, 16);
    eyeGeo.scale(1.35, 0.8, 0.5);

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(0.115, 0.26, 0.23);
    leftEye.rotation.z = 0.25;
    headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(-0.115, 0.26, 0.23);
    rightEye.rotation.z = -0.25;
    headGroup.add(rightEye);

    // 左腕＋拳
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(0.52, 0.78, 0);
    torsoGroup.add(leftArmPivot);
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.24), armorMat);
    leftArm.position.y = -0.28;
    leftArm.castShadow = true;
    leftArmPivot.add(leftArm);
    const leftFist = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), silverMat);
    leftFist.position.y = -0.65;
    leftArmPivot.add(leftFist);

    // 右腕＋拳
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.52, 0.78, 0);
    torsoGroup.add(rightArmPivot);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.24), armorMat);
    rightArm.position.y = -0.28;
    rightArm.castShadow = true;
    rightArmPivot.add(rightArm);
    const rightFist = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), silverMat);
    rightFist.position.y = -0.65;
    rightArmPivot.add(rightFist);

    // パワーアップ時に右手に握る純白ブレードのナイフ（普段は非表示）
    const handKnife = new THREE.Group();
    const knifeBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.18, 0.95),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    knifeBlade.position.set(0, 0, 0.55);
    handKnife.add(knifeBlade);

    const knifeGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2 })
    );
    knifeGuard.position.set(0, 0, 0.08);
    handKnife.add(knifeGuard);

    handKnife.position.set(0, -0.65, 0.15);
    handKnife.visible = false;
    rightArmPivot.add(handKnife);

    // 必殺技用の「細くて鋭い赤い両刃長槍（スピア）」モデル
    const ultimateSpear = new THREE.Group();
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0xaa0011, metalness: 0.7, roughness: 0.25 });
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xff1133 });
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.45 });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 11.4, 12), shaftMat);
    shaft.rotation.z = Math.PI / 2;
    ultimateSpear.add(shaft);

    const tipRight = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.8, 8), tipMat);
    tipRight.rotation.z = -Math.PI / 2;
    tipRight.position.x = 6.5;
    ultimateSpear.add(tipRight);

    const tipLeft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.8, 8), tipMat);
    tipLeft.rotation.z = Math.PI / 2;
    tipLeft.position.x = -6.5;
    ultimateSpear.add(tipLeft);

    const spearAura = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.16, 0.26), auraMat);
    ultimateSpear.add(spearAura);

    ultimateSpear.position.set(0, 0.45, 0.65);
    ultimateSpear.visible = false;
    torsoGroup.add(ultimateSpear);

    // 左脚＋ブーツ
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(0.2, 1.0, 0);
    root.add(leftLegPivot);
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 0.3), armorMat);
    leftLeg.position.y = -0.4;
    leftLeg.castShadow = true;
    leftLegPivot.add(leftLeg);
    const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.36), silverMat);
    leftBoot.position.set(0, -0.88, 0.03);
    leftLegPivot.add(leftBoot);

    // 右脚＋ブーツ
    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(-0.2, 1.0, 0);
    root.add(rightLegPivot);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 0.3), armorMat);
    rightLeg.position.y = -0.4;
    rightLeg.castShadow = true;
    rightLegPivot.add(rightLeg);
    const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.36), silverMat);
    rightBoot.position.set(0, -0.88, 0.03);
    rightLegPivot.add(rightBoot);

    // 衝撃波エフェクト
    const slashGeo = new THREE.RingGeometry(0.6, 3.2, 32);
    const slashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0 });
    const slashEffect = new THREE.Mesh(slashGeo, slashMat);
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
		const displayHp = Math.ceil(this.hp);
		document.getElementById('hp-count').innerText = displayHp;

		const hpBar = document.getElementById('hp-bar');
		hpBar.style.width = `${this.hp}%`;
		if (30 >= this.hp) {
			hpBar.style.background = 'linear-gradient(90deg, #e74c3c, #c0392b)';
		} else if (60 >= this.hp) {
			hpBar.style.background = 'linear-gradient(90deg, #f39c12, #f1c40f)';
		} else {
			hpBar.style.background = 'linear-gradient(90deg, #2ecc71, #a3cb38)';
		}
	}

  // ★ ナイフを拾って指定回数（デフォルト3回）パワーアップする
  equipKnife(uses = 3) {
    this.knifeUses = uses;
    this.parts.handKnife.visible = true;
    const statusEl = document.getElementById('knife-status');
    if (statusEl) {
      statusEl.style.display = 'block';
      document.getElementById('knife-uses').innerText = this.knifeUses;
    }
  }

  // 通常攻撃：3段パンチコンボ（ナイフ装備中は超威力＆1回ごとに使用回数を消費）
  // 通常攻撃：3段パンチコンボ（ナイフ装備中は超威力＆怪獣に命中した時だけ使用回数を消費）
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

    let attackMode = isFinisher ? 'finisher' : 'punch';
    if (hasKnife) {
      attackMode = isFinisher ? 'knife_finisher' : 'knife';
    }

    const hitAny = enemyManager.checkAttackHit(this.mesh.position, forward, attackMode);
    if (hitAny) {
      this.addSp(isFinisher ? 18 : 10);
      if (onHitCallback) onHitCallback(isFinisher || hasKnife);

      // ★ 怪獣に命中（刺した）した時だけナイフの使用回数を1減らし、0になったら消滅させる
      if (hasKnife) {
        this.knifeUses--;
        if (0 >= this.knifeUses) {
          this.knifeUses = 0;
          this.parts.handKnife.visible = false;
          const statusEl = document.getElementById('knife-status');
          if (statusEl) statusEl.style.display = 'none';
        } else {
          const usesEl = document.getElementById('knife-uses');
          if (usesEl) usesEl.innerText = this.knifeUses;
        }
      }
    }
  }

	// キック攻撃：大きく踏み込んで強吹き飛ばし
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
		const hitAny = enemyManager.checkAttackHit(this.mesh.position, forward, 'kick');
		if (hitAny) {
			this.addSp(16);
			if (onHitCallback) onHitCallback(true);
		}
	}

	// 必殺技：細くて鋭い赤い両刃長槍で360度一回転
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
		if (onHitCallback) {
			onHitCallback(true);
		}
	}

	// 敵の攻撃を受けたときの処理
	takeDamage(amount) {
		if (this.invincibleTimer > 0 || this.attackType === 'special') return false;
		this.hp = Math.max(0, this.hp - amount);
		this.updateHpUI();
		this.noDamageTimer = 0;
		this.hurtTimer = 0.25;
		this.invincibleTimer = 0.65;
		this.attackAnimTimer = 0;
		this.parts.armorMat.emissive.setHex(0xffffff);
		setTimeout(() => {
		if (this.parts.armorMat) this.parts.armorMat.emissive.setHex(0x000000);
		}, 120);
		const backward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.mesh.quaternion);
		this.knockbackVx = backward.x * 12;
		this.knockbackVz = backward.z * 12;
		return true;
	}

   update(dt, keys, stage, mouseTarget) {
    if (this.parts.slashMat.opacity > 0) {
      this.parts.slashMat.opacity -= dt * 3.5;
    }

    // 一定時間（4秒）敵から攻撃を受けなければ、HPが徐々に回復＆SPが徐々に減少
    this.noDamageTimer += dt;
    if (this.noDamageTimer >= 4.0) {
      if (100 > this.hp && this.hp > 0) {
        this.hp = Math.min(100, this.hp + 8 * dt);
        this.updateHpUI();
      }
      if (this.sp > 0) {
        this.addSp(-6 * dt);
      }
    }

    // 被弾後の点滅演出
    if (this.invincibleTimer > 0) {
      this.invincibleTimer -= dt;
      this.mesh.visible = Math.floor(this.invincibleTimer * 25) % 2 === 0;
      if (0 >= this.invincibleTimer) {
        this.mesh.visible = true;
      }
    }

    // 被弾時のノックバック移動と減衰
    if (Math.abs(this.knockbackVx) > 0.05 || Math.abs(this.knockbackVz) > 0.05) {
      this.mesh.position.x += this.knockbackVx * dt;
      this.mesh.position.z += this.knockbackVz * dt;
      this.knockbackVx *= 0.82;
      this.knockbackVz *= 0.82;
    }

    // ★ 上下キー：前進・後退 / 左右キー：主人公の向きを左右に回転
    let forwardInput = 0;
    let turnInput = 0;
    if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 1;
    if (keys['KeyA'] || keys['ArrowLeft']) turnInput += 1;  // 左回転
    if (keys['KeyD'] || keys['ArrowRight']) turnInput -= 1; // 右回転

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (0 >= this.comboResetTimer) this.comboStep = 0;
    }

    // ★ 向きの変更（左右キーで回転、またはマウスが動いたときはマウス方向を向く）
    const turnSpeed = 3.8; // キーボード旋回スピード
    if (turnInput !== 0 && 0 >= this.hurtTimer) {
      this.mesh.rotation.y += turnInput * turnSpeed * dt;
    } else if (mouseTarget && 0 >= this.hurtTimer) {
      const dx = mouseTarget.x - this.mesh.position.x;
      const dz = mouseTarget.z - this.mesh.position.z;
      if (dx * dx + dz * dz > 0.01) {
        this.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    // ★ 向いている方向を基準に前進・後退
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
    const isMoving = forwardInput !== 0 && 0 >= this.hurtTimer;

    if (isMoving) {
      this.mesh.position.addScaledVector(forward, forwardInput * this.speed * dt);
      this.walkCycle += dt * 14;
    } else {
      this.walkCycle = 0;
    }

    // アニメーション更新
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      this.parts.torsoGroup.rotation.set(-0.65, 0, 0.2);
      this.parts.leftArmPivot.rotation.set(-1.2, 0, 0.6);
      this.parts.rightArmPivot.rotation.set(-1.2, 0, -0.6);
      this.parts.leftLegPivot.rotation.set(-0.3, 0, 0);
      this.parts.rightLegPivot.rotation.set(0.2, 0, 0);

    } else if (this.attackAnimTimer > 0) {
      this.attackAnimTimer -= dt;

      if (this.attackType === 'special') {
        const progress = 1 - Math.max(0, this.attackAnimTimer / (this.specialDuration || 0.55));
        this.parts.torsoGroup.rotation.set(0, progress * Math.PI * 2, 0);
        this.parts.leftArmPivot.rotation.set(-1.35, 0, -0.35);
        this.parts.rightArmPivot.rotation.set(-1.35, 0, 0.35);
        this.parts.leftLegPivot.rotation.set(-0.25, 0, 0.2);
        this.parts.rightLegPivot.rotation.set(0.25, 0, -0.2);

      } else if (this.attackType === 'kick') {
        this.parts.torsoGroup.rotation.set(-0.45, 0.5, -0.2);
        this.parts.rightLegPivot.rotation.set(-1.85, 0, -0.25);
        this.parts.leftLegPivot.rotation.set(0.25, 0, 0);
        this.parts.rightArmPivot.rotation.set(0.6, 0, -0.5);
        this.parts.leftArmPivot.rotation.set(-0.8, 0, 0.4);

      } else if (this.comboStep === 1) {
        this.parts.torsoGroup.rotation.y = 0.7;
        this.parts.rightArmPivot.rotation.set(-1.55, 0, -0.2);
        this.parts.leftArmPivot.rotation.set(0.4, 0, 0);

      } else if (this.comboStep === 2) {
        this.parts.torsoGroup.rotation.y = -0.7;
        this.parts.leftArmPivot.rotation.set(-1.55, 0, 0.4);
        this.parts.rightArmPivot.rotation.set(0.4, 0, 0);

      } else {
        this.parts.torsoGroup.rotation.x = 0.4;
        this.parts.rightArmPivot.rotation.set(-1.7, 0, 0.2);
        this.parts.leftArmPivot.rotation.set(-1.7, 0, -0.2);
      }
    } else {
      this.attackType = 'none';
      this.parts.ultimateSpear.visible = false;
      this.parts.torsoGroup.rotation.set(0, 0, 0);

      const swing = isMoving ? Math.sin(this.walkCycle) * 0.8 : 0;
      this.parts.leftLegPivot.rotation.set(swing, 0, 0);
      this.parts.rightLegPivot.rotation.set(-swing, 0, 0);
      this.parts.leftArmPivot.rotation.set(-swing * 0.6 - 0.5, 0, 0);
      this.parts.rightArmPivot.rotation.set(swing * 0.6 - 0.5, 0, 0);
      this.parts.torsoGroup.position.y = 1.0 + (isMoving ? Math.abs(Math.sin(this.walkCycle)) * 0.1 : 0);
    }

    if (stage) {
      stage.resolveCollision(this.mesh.position, 0.55);
      stage.wrapPosition(this.mesh.position);
      this.mesh.position.y = stage.getHeightAt(this.mesh.position.x, this.mesh.position.z);
    }
  }


	// クリア直後：まずは凛々しく立ち止まる（カメラが寄ってくるのを待つ姿勢）
	prepareVictoryPose() {
		this.hurtTimer = 0;
		this.invincibleTimer = 0;
		this.attackAnimTimer = 0;
		this.attackType = 'none';
		this.mesh.visible = true;
		this.parts.ultimateSpear.visible = false;
		this.parts.handKnife.visible = false;
		this.parts.slashMat.opacity = 0;
		this.parts.torsoGroup.position.y = 1.0;
		this.parts.torsoGroup.rotation.set(0, 0, 0);
		this.parts.headGroup.rotation.set(0, 0, 0);
		this.parts.rightArmPivot.rotation.set(0, 0, 0);
		this.parts.leftArmPivot.rotation.set(0, 0, 0);
		this.parts.leftLegPivot.rotation.set(0, 0, 0.08);
		this.parts.rightLegPivot.rotation.set(0, 0, -0.08);
		this.victoryPoseProgress = 0;
	}

	// カメラが寄りきった後で、主人公がゆっくり勝利ポーズをとる（約1.0秒かけて動作）
	updateVictoryPose(dt) {
		if (1 > this.victoryPoseProgress) {
			this.victoryPoseProgress = Math.min(1, this.victoryPoseProgress + dt * 1.0);
		}
		const t = this.victoryPoseProgress;
		const ease = t * t * (3 - 2 * t);
		// 胸を少し張る
		this.parts.torsoGroup.rotation.set(-0.08 * ease, 0, 0);
		// ゆっくり少し上（空）を向く
		this.parts.headGroup.rotation.set(-0.28 * ease, 0, 0);
		// 右手をゆっくり高く上げる
		this.parts.rightArmPivot.rotation.set(-2.95 * ease, 0, -0.15 * ease);
		// 左手は軽く腰の横へ構える
		this.parts.leftArmPivot.rotation.set(0.15 * ease, 0, 0.22 * ease);
	}

	// リトライ時に主人公の状態を初期化する
  // リトライ時に主人公の状態を初期化する
  reset(stage) {
    this.hp = 100;
    this.sp = 0;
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

    // ★ ナイフの残り回数もリセット
    this.knifeUses = 0;
    this.parts.handKnife.visible = false;
    const statusEl = document.getElementById('knife-status');
    if (statusEl) statusEl.style.display = 'none';

    this.victoryPoseProgress = 0;
    this.mesh.visible = true;
    this.mesh.position.set(0, stage ? stage.getHeightAt(0, 0) : 0, 0);
    this.mesh.rotation.set(0, 0, 0);

    this.parts.ultimateSpear.visible = false;
    this.parts.slashMat.opacity = 0;
    this.parts.torsoGroup.rotation.set(0, 0, 0);
    this.parts.headGroup.rotation.set(0, 0, 0);
    this.parts.leftArmPivot.rotation.set(0, 0, 0);
    this.parts.rightArmPivot.rotation.set(0, 0, 0);
    this.parts.leftLegPivot.rotation.set(0, 0, 0);
    this.parts.rightLegPivot.rotation.set(0, 0, 0);
    this.parts.armorMat.emissive.setHex(0x000000);

    this.updateHpUI();
    this.addSp(0);
  }
  
}