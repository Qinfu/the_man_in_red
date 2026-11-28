
class EnemyManager {

  constructor(scene, onKoCallback, maxTotalSpawn = 50) {
    this.scene = scene;
    this.enemies = [];
    this.MAX_ENEMIES = 15; // 同時にフィールド上に存在できる最大数
    this.maxTotalSpawn = maxTotalSpawn; // ゲーム全体で出現する怪獣の総数（TARGET_KO_COUNT）
    this.totalSpawnedCount = 0;         // これまでにフィールドへ出現させた累計数
    this.spawnTimer = 0;
    this.onKoCallback = onKoCallback;

    // 自動追尾をし続けるかどうかのフラグ（false: 一定距離で追跡終了 / true: 永遠に追尾）
    this.autoChaseForever = true;

    // ★ バトルモードの怪獣の近くにいる仲間も自動的に攻撃モードになるフラグ
    this.chainAggro = true;
    this.chainAggroDist = 14.0; // バトルモード中の怪獣から何m以内の仲間に連鎖するか

    // 怪獣の索敵・追跡パラメータ
    this.allyAlertDist = 22.0; // 攻撃がヒットした瞬間に反応する周囲の距離
    this.loseAggroDist = 35.0; // 主人公と何m以上離れたら追いかけるのを止めるか

    // 誰か1体でも攻撃モード（追跡中）かどうか（BGM制御用）
    this.isAnyAggro = false;
  }

  // 3種類の怪獣モデル＆ステータスを生成（個別の eyeMat を保持）
  createKaijuVariant(type) {
    const group = new THREE.Group();
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xdff9fb });
    // ★ 怪獣1体ごとに目の色を個別に変えられるよう、毎回 new する（通常時は黄色）
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });

    if (type === 'speed') {
      // 【1. スピード型：深い青（ラプトル・前傾恐竜スタイル）】
      const baseColor = 0x1e3799;
      const skinMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.6 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 1.8), skinMat);
      body.position.set(0, 1.1, 0);
      body.rotation.x = 0.35;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.1), skinMat);
      head.position.set(0, 1.7, 1.0);
      group.add(head);

      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 4), hornMat);
      crest.position.set(0, 2.0, 0.6);
      crest.rotation.x = -0.8;
      group.add(crest);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.15, 0.2), eyeMat);
      eye.position.set(0, 1.75, 1.3);
      group.add(eye);

      const armLPivot = new THREE.Group();
      armLPivot.position.set(0.6, 1.35, 0.55);
      group.add(armLPivot);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.28), skinMat);
      armL.position.set(0, -0.32, 0.15);
      armL.rotation.x = -0.4;
      armLPivot.add(armL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(-0.6, 1.35, 0.55);
      group.add(armRPivot);
      const armR = armL.clone();
      armRPivot.add(armR);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.4), skinMat);
      legL.position.set(0.35, 0.45, -0.1);
      group.add(legL);
      const legR = legL.clone();
      legR.position.x = -0.35;
      group.add(legR);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 2.0), skinMat);
      tail.position.set(0, 1.1, -1.5);
      tail.rotation.x = -0.15;
      group.add(tail);

      group.scale.setScalar(0.6);

      return {
        mesh: group, bodyMat: skinMat, eyeMat, baseColor,
        armLPivot, armRPivot,
        hp: 20, speed: 6.8, attackRange: 2.3
      };

    } else if (type === 'power') {
      // 【2. パワー型：明るいオレンジ（ゴリラ怪獣スタイル）】
      const baseColor = 0xe67e22;
      const skinMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.7 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.5, 1.8), skinMat);
      body.position.y = 1.8;
      body.castShadow = true;
      group.add(body);

      const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 5), hornMat);
      spikeL.position.set(1.2, 3.1, 0);
      spikeL.rotation.z = -0.4;
      group.add(spikeL);
      const spikeR = spikeL.clone();
      spikeR.position.x = -1.2;
      spikeR.rotation.z = 0.4;
      group.add(spikeR);

      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), skinMat);
      head.position.set(0, 3.2, 0.4);
      group.add(head);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.15), eyeMat);
      eye.position.set(0, 3.25, 0.95);
      group.add(eye);

      const armLPivot = new THREE.Group();
      armLPivot.position.set(1.5, 2.5, 0.2);
      group.add(armLPivot);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.9, 0.65), skinMat);
      armL.position.set(0, -0.85, 0.15);
      armL.rotation.x = -0.25;
      armL.castShadow = true;
      armLPivot.add(armL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(-1.5, 2.5, 0.2);
      group.add(armRPivot);
      const armR = armL.clone();
      armRPivot.add(armR);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.75), skinMat);
      legL.position.set(0.65, 0.45, 0);
      group.add(legL);
      const legR = legL.clone();
      legR.position.x = -0.65;
      group.add(legR);

      group.scale.setScalar(0.65);

      return {
        mesh: group, bodyMat: skinMat, eyeMat, baseColor,
        armLPivot, armRPivot,
        hp: 60, speed: 3.1, attackRange: 3.0
      };

    } else {
      // 【3. バランス型（ノーマル）：深い青緑（二足歩行の王道怪獣スタイル）】
      const baseColor = 0x006266;
      const skinMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.7 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 1.2), skinMat);
      body.position.y = 1.4;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.0), skinMat);
      head.position.set(0, 2.5, 0.3);
      group.add(head);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.1), eyeMat);
      eye.position.set(0, 2.55, 0.8);
      group.add(eye);

      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 6), hornMat);
      hornL.position.set(0.3, 3.0, 0.3);
      group.add(hornL);
      const hornR = hornL.clone();
      hornR.position.x = -0.3;
      group.add(hornR);

      const armLPivot = new THREE.Group();
      armLPivot.position.set(0.95, 2.05, 0.15);
      group.add(armLPivot);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), skinMat);
      armL.position.set(0, -0.45, 0.15);
      armL.rotation.x = -0.45;
      armL.castShadow = true;
      armLPivot.add(armL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(-0.95, 2.05, 0.15);
      group.add(armRPivot);
      const armR = armL.clone();
      armRPivot.add(armR);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 0.5), skinMat);
      legL.position.set(0.4, 0.4, 0);
      group.add(legL);
      const legR = legL.clone();
      legR.position.x = -0.4;
      group.add(legR);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.4), skinMat);
      tail.position.set(0, 0.8, -1.0);
      tail.rotation.x = -0.3;
      group.add(tail);

      group.scale.setScalar(0.8);

      return {
        mesh: group, bodyMat: skinMat, eyeMat, baseColor,
        armLPivot, armRPivot,
        hp: 30, speed: 4.5, attackRange: 2.7
      };
    }
  }

  spawnKaiju(playerPos, stage) {
    if (this.enemies.length >= this.MAX_ENEMIES) return;
    if (this.totalSpawnedCount >= this.maxTotalSpawn) return;

    this.totalSpawnedCount++;

    const r = Math.random();
    const type = r > 0.6 ? 'normal' : (r > 0.25 ? 'speed' : 'power');
    const kaijuData = this.createKaijuVariant(type);

    let spawnX = playerPos.x;
    let spawnZ = playerPos.z;
    const minSpawnGap = 10.0;

    for (let attempt = 0; 10 > attempt; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 22 + Math.random() * 33;
      let candX = playerPos.x + Math.cos(angle) * dist;
      let candZ = playerPos.z + Math.sin(angle) * dist;

      if (stage) {
        candX = stage.wrapCoord(candX);
        candZ = stage.wrapCoord(candZ);
      }

      const isTooClose = this.enemies.some(other => {
        if (other.state === 'dead') return false;
        const d = stage
          ? stage.getDelta({ x: candX, z: candZ }, other.homePos)
          : { dx: other.homePos.x - candX, dz: other.homePos.z - candZ };
        return minSpawnGap > Math.hypot(d.dx, d.dz);
      });

      spawnX = candX;
      spawnZ = candZ;
      if (!isTooClose) break;
    }

    kaijuData.mesh.position.set(spawnX, 0, spawnZ);

    const wanderAngle = Math.random() * Math.PI * 2;
    kaijuData.mesh.rotation.y = wanderAngle;

    this.scene.add(kaijuData.mesh);
    this.enemies.push({
      mesh: kaijuData.mesh,
      bodyMat: kaijuData.bodyMat,
      eyeMat: kaijuData.eyeMat,
      baseColor: kaijuData.baseColor,
      armLPivot: kaijuData.armLPivot,
      armRPivot: kaijuData.armRPivot,
      hp: kaijuData.hp,
      speed: kaijuData.speed,
      attackRange: kaijuData.attackRange,
      type: type,
      state: 'chase',
      isAggro: false,
      attackCooldown: 0,
      attackSwingTimer: 0,
      vx: 0, vy: 0, vz: 0,
      rotSpeed: 0,
      walkCycle: Math.random() * 10,
      worldPos: new THREE.Vector3(spawnX, 0, spawnZ), // ★ ループ空間の正規座標
      homePos: new THREE.Vector3(spawnX, 0, spawnZ),  // ★ 最初の出現位置
      wanderAngle: wanderAngle,
      wanderTimer: 1.0 + Math.random() * 2.5,
      isWanderingMove: true
    });
  }

  // ★ isUltimate（必殺技の大剣なぎ払い）にも対応
  checkAttackHit(playerPos, forward, attackMode) {
    let attackRange = 3.6;
    if (attackMode === 'knife') attackRange = 4.2;
    if (attackMode === 'finisher' || attackMode === 'knife_finisher') attackRange = 5.2;
    if (attackMode === 'kick') attackRange = 4.6;
    if (attackMode === 'ultimate') attackRange = 8.5;

    let hitAny = false;

    this.enemies.forEach(enemy => {
      if (enemy.state === 'dead') return;

      const dx = enemy.mesh.position.x - playerPos.x;
      const dz = enemy.mesh.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);

      const dirToEnemy = new THREE.Vector3(dx, 0, dz).normalize();
      const dot = forward.dot(dirToEnemy);

      let inAngle = false;
      if (attackMode === 'ultimate' || attackMode === 'finisher' || attackMode === 'knife_finisher') {
        inAngle = true;
      } else {
        inAngle = (dot > 0.1 || 2.2 > dist);
      }

      if (attackRange >= dist && inAngle) {
        hitAny = true;

        // ダメージを受けた怪獣が攻撃モードになる
        enemy.isAggro = true;
        if (enemy.eyeMat) enemy.eyeMat.color.setHex(0xd500f9);

        // ★ chainAggro が true の場合、周囲の仲間も連動して攻撃モードになる
        if (this.chainAggro) {
          this.enemies.forEach(ally => {
            if (ally.state === 'dead') return;
            const allyDist = Math.hypot(
              ally.mesh.position.x - enemy.mesh.position.x,
              ally.mesh.position.z - enemy.mesh.position.z
            );
            if (this.allyAlertDist >= allyDist) {
              ally.isAggro = true;
              if (ally.eyeMat) ally.eyeMat.color.setHex(0xd500f9);
            }
          });
        }

        let damage = 10;
        if (attackMode === 'kick') damage = 15;
        if (attackMode === 'finisher') damage = 20;
        if (attackMode === 'knife' || attackMode === 'knife_finisher') damage = 30;
        if (attackMode === 'ultimate') damage = 999;
        enemy.hp -= damage;

        enemy.bodyMat.emissive.setHex(0xffffff);
        setTimeout(() => { if (enemy.bodyMat) enemy.bodyMat.emissive.setHex(0x000000); }, 80);

        const resist = (attackMode !== 'ultimate' && enemy.type === 'power') ? 0.55 : 1.0;
        let basePush = 8;
        if (attackMode === 'finisher' || attackMode === 'knife_finisher') basePush = 22;
        if (attackMode === 'kick') basePush = 28;
        if (attackMode === 'ultimate') basePush = 45;

        enemy.vx = dirToEnemy.x * basePush * resist;
        enemy.vz = dirToEnemy.z * basePush * resist;

        if (0 >= enemy.hp) {
          enemy.state = 'dead';
          enemy.vy = attackMode === 'ultimate' ? 28 : (attackMode === 'kick' ? 22 : 18);
          enemy.vx = dirToEnemy.x * (attackMode === 'ultimate' ? 45 : 28);
          enemy.vz = dirToEnemy.z * (attackMode === 'ultimate' ? 45 : 28);
          enemy.rotSpeed = attackMode === 'ultimate' ? 25 : 16;
          if (this.onKoCallback) this.onKoCallback();
        }
      }
    });

    return hitAny;
  }

  update(dt, player, stage, onPlayerHit) {
    this.spawnTimer -= dt;
    const aliveCount = this.enemies.filter(e => e.state !== 'dead').length;

    if (this.maxTotalSpawn > this.totalSpawnedCount) {
      if (aliveCount === 0 || (this.MAX_ENEMIES > aliveCount && 0 >= this.spawnTimer)) {
        this.spawnKaiju(player.mesh.position, stage);
        this.spawnTimer = 0.5;
      }
    }

    let someoneAttacking = this.enemies.some(e => e.attackSwingTimer > 0);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.state === 'dead') {
        e.mesh.position.x += e.vx * dt;
        e.mesh.position.y += e.vy * dt;
        e.mesh.position.z += e.vz * dt;
        e.vy -= 40 * dt;
        e.mesh.rotation.x += e.rotSpeed * dt;
        e.mesh.rotation.z += e.rotSpeed * dt;

        const groundY = stage ? stage.getHeightAt(e.mesh.position.x, e.mesh.position.z) : 0;
        if (groundY - 15 > e.mesh.position.y) {
          this.scene.remove(e.mesh);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // ループ境界をまたいだプレイヤーとの最短ベクトルを計算
      const deltaToPlayer = stage
        ? stage.getDelta(e.worldPos, player.mesh.position)
        : { dx: player.mesh.position.x - e.worldPos.x, dz: player.mesh.position.z - e.worldPos.z };

      const toPlayer = new THREE.Vector3(deltaToPlayer.dx, 0, deltaToPlayer.dz);
      const dist = toPlayer.length();

      // autoChaseForever が false の場合のみ、一定距離離れたら追跡を止める
      if (!this.autoChaseForever && e.isAggro && dist > this.loseAggroDist) {
        e.isAggro = false;
        if (e.eyeMat) e.eyeMat.color.setHex(0xffff00);
        e.attackSwingTimer = 0;
        e.wanderTimer = 0;
      }

      // 物理ノックバック移動を worldPos に適用
      e.worldPos.x += e.vx * dt;
      e.worldPos.z += e.vz * dt;
      e.vx *= 0.85;
      e.vz *= 0.85;

      const bodyRadius = e.type === 'power' ? 0.9 : (e.type === 'speed' ? 0.45 : 0.65);

      // 怪獣同士の重なり防止 ＆ バトルモードの連鎖判定
      for (let j = 0; this.enemies.length > j; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        if (other.state === 'dead') continue;

        const dOther = stage
          ? stage.getDelta(other.worldPos, e.worldPos)
          : { dx: e.worldPos.x - other.worldPos.x, dz: e.worldPos.z - other.worldPos.z };
        const distSq = dOther.dx * dOther.dx + dOther.dz * dOther.dz;

        // ★ chainAggro が true で自分がバトルモードなら、近くにいる仲間も自動的に攻撃モードにする
        if (this.chainAggro && e.isAggro && !other.isAggro) {
          if (this.chainAggroDist * this.chainAggroDist >= distSq) {
            other.isAggro = true;
            if (other.eyeMat) other.eyeMat.color.setHex(0xd500f9);
          }
        }

        // 怪獣同士の重なり防止（押し出し処理）
        const otherRadius = other.type === 'power' ? 0.9 : (other.type === 'speed' ? 0.45 : 0.65);
        const minDist = bodyRadius + otherRadius + 0.35;

        if (minDist * minDist > distSq) {
          const d = Math.sqrt(distSq);
          if (d > 0.0001) {
            const push = (minDist - d) * 0.5;
            e.worldPos.x += (dOther.dx / d) * push;
            e.worldPos.z += (dOther.dz / d) * push;
          } else {
            e.worldPos.x += minDist * 0.5;
          }
        }
      }

      if (!e.isAggro) {
        // 非攻撃モード（最初の出現位置 homePos の周辺で散歩）
        const dHome = stage
          ? stage.getDelta(e.worldPos, e.homePos)
          : { dx: e.homePos.x - e.worldPos.x, dz: e.homePos.z - e.worldPos.z };
        const distFromHome = Math.hypot(dHome.dx, dHome.dz);

        if (distFromHome > 12.0) {
          e.wanderAngle = Math.atan2(dHome.dx, dHome.dz);
          e.isWanderingMove = true;
          e.wanderTimer = 1.5;
        } else {
          e.wanderTimer -= dt;
          if (0 >= e.wanderTimer) {
            e.isWanderingMove = 0.7 > Math.random();
            e.wanderAngle = Math.random() * Math.PI * 2;
            e.wanderTimer = 1.5 + Math.random() * 2.5;
          }
        }

        e.mesh.rotation.y = e.wanderAngle;

        if (e.isWanderingMove) {
          e.worldPos.x += Math.sin(e.wanderAngle) * (e.speed * 0.35) * dt;
          e.worldPos.z += Math.cos(e.wanderAngle) * (e.speed * 0.35) * dt;
          e.walkCycle += dt * 5;
          e.mesh.rotation.z = Math.sin(e.walkCycle) * 0.06;
          if (e.armLPivot && e.armRPivot) {
            e.armLPivot.rotation.x = Math.sin(e.walkCycle) * 0.25;
            e.armRPivot.rotation.x = -Math.sin(e.walkCycle) * 0.25;
          }
        } else {
          e.walkCycle += dt * 2;
          e.mesh.rotation.z = Math.sin(e.walkCycle) * 0.02;
          if (e.armLPivot && e.armRPivot) {
            e.armLPivot.rotation.set(0, 0, 0);
            e.armRPivot.rotation.set(0, 0, 0);
          }
        }
      } else {
        // 攻撃モード（追跡＆攻撃AI）
        if (dist > 0.001) {
          toPlayer.normalize();
        }

        e.mesh.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
        e.walkCycle += dt * (e.type === 'speed' ? 14 : 7);
        e.mesh.rotation.z = Math.sin(e.walkCycle) * 0.08;

        if (e.attackCooldown > 0) {
          e.attackCooldown -= dt;
        }

        if (dist > e.attackRange) {
          e.worldPos.x += toPlayer.x * e.speed * dt;
          e.worldPos.z += toPlayer.z * e.speed * dt;
        } else if (!someoneAttacking && 0 >= e.attackCooldown) {
          e.attackSwingTimer = 0.45;
          e.attackCooldown = e.type === 'speed' ? 1.1 : 1.4;
          someoneAttacking = true;

          const dmg = e.type === 'power' ? 18 : 10;
          const damaged = player.takeDamage(dmg);
          if (damaged && onPlayerHit) onPlayerHit();
        } else {
          e.worldPos.x += -toPlayer.z * (e.speed * 0.6) * dt;
          e.worldPos.z += toPlayer.x * (e.speed * 0.6) * dt;
        }

        if (e.armLPivot && e.armRPivot) {
          if (e.attackSwingTimer > 0) {
            e.attackSwingTimer -= dt;
            const flail = Math.sin(e.attackSwingTimer * 35);
            e.armLPivot.rotation.set(-1.1 + flail * 1.1, 0, -0.35);
            e.armRPivot.rotation.set(-1.1 - flail * 1.1, 0, 0.35);
          } else {
            const armSwing = Math.sin(e.walkCycle) * 0.4;
            e.armLPivot.rotation.set(armSwing, 0, 0);
            e.armRPivot.rotation.set(-armSwing, 0, 0);
          }
        }
      }

      // 障害物押し戻し＆ループ座標の正規化、プレイヤーから見える相対位置へ3Dメッシュを配置
      if (stage) {
        stage.resolveCollision(e.worldPos, bodyRadius);
        stage.wrapPosition(e.worldPos);
        const rel = stage.getDelta(player.mesh.position, e.worldPos);
        e.mesh.position.x = player.mesh.position.x + rel.dx;
        e.mesh.position.z = player.mesh.position.z + rel.dz;
        e.mesh.position.y = stage.getHeightAt(e.mesh.position.x, e.mesh.position.z);
      } else {
        e.mesh.position.copy(e.worldPos);
      }
    }

    // ★ BGMの自動切り替え（1体でも追跡中ならバトルBGM、全員通常状態なら通常BGM）
    const currentAnyAggro = this.enemies.some(e => e.state !== 'dead' && e.isAggro);
    if (currentAnyAggro !== this.isAnyAggro) {
      this.isAnyAggro = currentAnyAggro;
      if (typeof sound !== 'undefined') {
        if (this.isAnyAggro) {
          sound.playBgm('fight');
        } else {
          sound.playBgm('normal');
        }
      }
    }
  }

  // ★ 主人公が生きている怪獣をすり抜けないよう押し戻す
  resolvePlayerCollision(playerPos, playerRadius = 0.55) {
    for (let i = 0; this.enemies.length > i; i++) {
      const e = this.enemies[i];
      if (e.state === 'dead') continue;

      const enemyRadius = e.type === 'power' ? 0.9 : (e.type === 'speed' ? 0.45 : 0.65);
      const minDist = playerRadius + enemyRadius;

      // e.mesh.position はすでに playerPos からの最短相対位置にある
      const dx = playerPos.x - e.mesh.position.x;
      const dz = playerPos.z - e.mesh.position.z;
      const distSq = dx * dx + dz * dz;

      if (minDist * minDist > distSq) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const pushOut = minDist - dist;
          playerPos.x += (dx / dist) * pushOut;
          playerPos.z += (dz / dist) * pushOut;
        } else {
          playerPos.x += minDist;
        }
      }
    }
  }

  // ★ リトライ時に今いる怪獣をすべて消去して初期化する
  reset() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      this.scene.remove(this.enemies[i].mesh);
    }
    this.enemies = [];
    this.totalSpawnedCount = 0; // ★ リトライ時に累計出現数もリセット
    this.spawnTimer = 0;
    this.isAnyAggro = false;
  }

}