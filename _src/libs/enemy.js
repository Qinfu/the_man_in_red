const KAIJU_SPECS = {
  speed:  { color: 0x1e3799, scale: 0.60, hp: 20, speed: 6.8, attackRange: 2.3, radius: 0.45, damage: 10, cooldown: 1.1 },
  power:  { color: 0xe67e22, scale: 0.65, hp: 60, speed: 3.1, attackRange: 3.0, radius: 0.90, damage: 18, cooldown: 1.4 },
  normal: { color: 0x006266, scale: 0.80, hp: 30, speed: 4.5, attackRange: 2.7, radius: 0.65, damage: 10, cooldown: 1.4 }
};

class EnemyManager {
  constructor(scene, onKoCallback, maxTotalSpawn = 50) {
    this.scene = scene;
    this.enemies = [];
    this.MAX_ENEMIES = 15;
    this.maxTotalSpawn = maxTotalSpawn;
    this.totalSpawnedCount = 0;
    this.spawnTimer = 0;
    this.onKoCallback = onKoCallback;

    // 怪獣AI設定フラグ・距離パラメータ
    this.autoChaseForever = false; // true: 一度敵対したら永遠に追尾 / false: 一定距離で追跡終了
    this.chainAggro = true;        // true: バトルモードの怪獣の近くにいる仲間も連鎖的に攻撃モード化
    this.chainAggroDist = 14.0;
    this.allyAlertDist = 22.0;
    this.loseAggroDist = 35.0;

    this.isAnyAggro = false;
  }

  setAggro(enemy, active) {
    enemy.isAggro = active;
    if (enemy.eyeMat) {
      enemy.eyeMat.color.setHex(active ? 0xd500f9 : 0xffff00);
    }
    if (!active) {
      enemy.attackSwingTimer = 0;
      enemy.wanderTimer = 0;
    }
  }

  createKaijuVariant(type) {
    const spec = KAIJU_SPECS[type] || KAIJU_SPECS.normal;
    const group = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: type === 'speed' ? 0.6 : 0.7 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xdff9fb });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });

    let armLPivot, armRPivot;

    if (type === 'speed') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 1.8), skinMat);
      body.position.set(0, 1.1, 0);
      body.rotation.x = 0.35;
      body.castShadow = true;

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.1), skinMat);
      head.position.set(0, 1.7, 1.0);

      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 4), hornMat);
      crest.position.set(0, 2.0, 0.6);
      crest.rotation.x = -0.8;

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.15, 0.2), eyeMat);
      eye.position.set(0, 1.75, 1.3);

      armLPivot = new THREE.Group();
      armLPivot.position.set(0.6, 1.35, 0.55);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.28), skinMat);
      armL.position.set(0, -0.32, 0.15);
      armL.rotation.x = -0.4;
      armLPivot.add(armL);

      armRPivot = new THREE.Group();
      armRPivot.position.set(-0.6, 1.35, 0.55);
      armRPivot.add(armL.clone());

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.4), skinMat);
      legL.position.set(0.35, 0.45, -0.1);
      const legR = legL.clone();
      legR.position.x = -0.35;

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 2.0), skinMat);
      tail.position.set(0, 1.1, -1.5);
      tail.rotation.x = -0.15;

      group.add(body, head, crest, eye, armLPivot, armRPivot, legL, legR, tail);
    } else if (type === 'power') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.5, 1.8), skinMat);
      body.position.y = 1.8;
      body.castShadow = true;

      const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 5), hornMat);
      spikeL.position.set(1.2, 3.1, 0);
      spikeL.rotation.z = -0.4;
      const spikeR = spikeL.clone();
      spikeR.position.x = -1.2;
      spikeR.rotation.z = 0.4;

      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), skinMat);
      head.position.set(0, 3.2, 0.4);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.15), eyeMat);
      eye.position.set(0, 3.25, 0.95);

      armLPivot = new THREE.Group();
      armLPivot.position.set(1.5, 2.5, 0.2);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.9, 0.65), skinMat);
      armL.position.set(0, -0.85, 0.15);
      armL.rotation.x = -0.25;
      armL.castShadow = true;
      armLPivot.add(armL);

      armRPivot = new THREE.Group();
      armRPivot.position.set(-1.5, 2.5, 0.2);
      armRPivot.add(armL.clone());

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.75), skinMat);
      legL.position.set(0.65, 0.45, 0);
      const legR = legL.clone();
      legR.position.x = -0.65;

      group.add(body, spikeL, spikeR, head, eye, armLPivot, armRPivot, legL, legR);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 1.2), skinMat);
      body.position.y = 1.4;
      body.castShadow = true;

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.0), skinMat);
      head.position.set(0, 2.5, 0.3);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.1), eyeMat);
      eye.position.set(0, 2.55, 0.8);

      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 6), hornMat);
      hornL.position.set(0.3, 3.0, 0.3);
      const hornR = hornL.clone();
      hornR.position.x = -0.3;

      armLPivot = new THREE.Group();
      armLPivot.position.set(0.95, 2.05, 0.15);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), skinMat);
      armL.position.set(0, -0.45, 0.15);
      armL.rotation.x = -0.45;
      armL.castShadow = true;
      armLPivot.add(armL);

      armRPivot = new THREE.Group();
      armRPivot.position.set(-0.95, 2.05, 0.15);
      armRPivot.add(armL.clone());

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 0.5), skinMat);
      legL.position.set(0.4, 0.4, 0);
      const legR = legL.clone();
      legR.position.x = -0.4;

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.4), skinMat);
      tail.position.set(0, 0.8, -1.0);
      tail.rotation.x = -0.3;

      group.add(body, head, eye, hornL, hornR, armLPivot, armRPivot, legL, legR, tail);
    }

    group.scale.setScalar(spec.scale);
    return { mesh: group, bodyMat: skinMat, eyeMat, armLPivot, armRPivot, spec };
  }

  spawnKaiju(playerPos, stage) {
    if (this.enemies.length >= this.MAX_ENEMIES || this.totalSpawnedCount >= this.maxTotalSpawn) return;
    this.totalSpawnedCount++;

    const r = Math.random();
    const type = r > 0.6 ? 'normal' : (r > 0.25 ? 'speed' : 'power');
    const data = this.createKaijuVariant(type);

    let spawnX = playerPos.x;
    let spawnZ = playerPos.z;
    for (let attempt = 0; 10 > attempt; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 22 + Math.random() * 33;
      let cx = playerPos.x + Math.cos(angle) * dist;
      let cz = playerPos.z + Math.sin(angle) * dist;
      if (stage) {
        cx = stage.wrapCoord(cx);
        cz = stage.wrapCoord(cz);
      }

      const tooClose = this.enemies.some((other) => {
        if (other.state === 'dead') return false;
        const d = stage ? stage.getDelta({ x: cx, z: cz }, other.homePos) : { dx: other.homePos.x - cx, dz: other.homePos.z - cz };
        return 10.0 > Math.hypot(d.dx, d.dz);
      });

      spawnX = cx;
      spawnZ = cz;
      if (!tooClose) break;
    }

    const wanderAngle = Math.random() * Math.PI * 2;
    data.mesh.position.set(spawnX, 0, spawnZ);
    data.mesh.rotation.y = wanderAngle;
    this.scene.add(data.mesh);

    this.enemies.push({
      mesh: data.mesh,
      bodyMat: data.bodyMat,
      eyeMat: data.eyeMat,
      armLPivot: data.armLPivot,
      armRPivot: data.armRPivot,
      spec: data.spec,
      hp: data.spec.hp,
      type,
      state: 'chase',
      isAggro: false,
      attackCooldown: 0,
      attackSwingTimer: 0,
      vx: 0, vy: 0, vz: 0,
      rotSpeed: 0,
      walkCycle: Math.random() * 10,
      worldPos: new THREE.Vector3(spawnX, 0, spawnZ),
      homePos: new THREE.Vector3(spawnX, 0, spawnZ),
      wanderAngle,
      wanderTimer: 1.0 + Math.random() * 2.5,
      isWanderingMove: true
    });
  }

  checkAttackHit(playerPos, forward, attackMode) {
    const ranges = { punch: 3.6, knife: 4.2, finisher: 5.2, knife_finisher: 5.2, kick: 4.6, ultimate: 8.5 };
    const damages = { punch: 10, kick: 15, finisher: 20, knife: 30, knife_finisher: 30, ultimate: 999 };
    const pushes = { punch: 8, knife: 8, finisher: 22, knife_finisher: 22, kick: 28, ultimate: 45 };

    const attackRange = ranges[attackMode] || 3.6;
    const damage = damages[attackMode] || 10;
    const basePush = pushes[attackMode] || 8;
    const isOmni = (attackMode === 'ultimate' || attackMode === 'finisher' || attackMode === 'knife_finisher');

    let hitAny = false;

    this.enemies.forEach((enemy) => {
      if (enemy.state === 'dead') return;

      const dx = enemy.mesh.position.x - playerPos.x;
      const dz = enemy.mesh.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const dirToEnemy = new THREE.Vector3(dx, 0, dz).normalize();

      if (attackRange >= dist && (isOmni || forward.dot(dirToEnemy) > 0.1 || 2.2 > dist)) {
        hitAny = true;
        this.setAggro(enemy, true);

        if (this.chainAggro) {
          this.enemies.forEach((ally) => {
            if (ally.state !== 'dead' && !ally.isAggro) {
              const allyDist = Math.hypot(ally.mesh.position.x - enemy.mesh.position.x, ally.mesh.position.z - enemy.mesh.position.z);
              if (this.allyAlertDist >= allyDist) this.setAggro(ally, true);
            }
          });
        }

        enemy.hp -= damage;
        enemy.bodyMat.emissive.setHex(0xffffff);
        setTimeout(() => { if (enemy.bodyMat) enemy.bodyMat.emissive.setHex(0x000000); }, 80);

        const resist = (attackMode !== 'ultimate' && enemy.type === 'power') ? 0.55 : 1.0;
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
      const deltaToPlayer = stage ? stage.getDelta(e.worldPos, player.mesh.position) : { dx: player.mesh.position.x - e.worldPos.x, dz: player.mesh.position.z - e.worldPos.z };
      const toPlayer = new THREE.Vector3(deltaToPlayer.dx, 0, deltaToPlayer.dz);
      const dist = toPlayer.length();
      if (!this.autoChaseForever && e.isAggro && dist > this.loseAggroDist) {
        this.setAggro(e, false);
      }
      e.worldPos.x += e.vx * dt;
      e.worldPos.z += e.vz * dt;
      e.vx *= 0.85;
      e.vz *= 0.85;
      // 怪獣同士の重なり防止＆バトルモード連鎖
      for (let j = 0; this.enemies.length > j; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        if (other.state === 'dead') continue;
        const dOther = stage ? stage.getDelta(other.worldPos, e.worldPos) : { dx: e.worldPos.x - other.worldPos.x, dz: e.worldPos.z - other.worldPos.z };
        const distSq = dOther.dx * dOther.dx + dOther.dz * dOther.dz;
        if (this.chainAggro && e.isAggro && !other.isAggro && this.chainAggroDist * this.chainAggroDist >= distSq) {
          this.setAggro(other, true);
        }
        const minDist = e.spec.radius + other.spec.radius + 0.35;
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
        const dHome = stage ? stage.getDelta(e.worldPos, e.homePos) : { dx: e.homePos.x - e.worldPos.x, dz: e.homePos.z - e.worldPos.z };
        if (Math.hypot(dHome.dx, dHome.dz) > 12.0) {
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
          e.worldPos.x += Math.sin(e.wanderAngle) * (e.spec.speed * 0.35) * dt;
          e.worldPos.z += Math.cos(e.wanderAngle) * (e.spec.speed * 0.35) * dt;
          e.walkCycle += dt * 5;
          e.mesh.rotation.z = Math.sin(e.walkCycle) * 0.06;
          e.armLPivot.rotation.x = Math.sin(e.walkCycle) * 0.25;
          e.armRPivot.rotation.x = -Math.sin(e.walkCycle) * 0.25;
        } else {
          e.walkCycle += dt * 2;
          e.mesh.rotation.z = Math.sin(e.walkCycle) * 0.02;
          e.armLPivot.rotation.set(0, 0, 0);
          e.armRPivot.rotation.set(0, 0, 0);
        }
      } else {
        if (dist > 0.001) toPlayer.normalize();
        e.mesh.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
        e.walkCycle += dt * (e.type === 'speed' ? 14 : 7);
        e.mesh.rotation.z = Math.sin(e.walkCycle) * 0.08;
        if (e.attackCooldown > 0) e.attackCooldown -= dt;
        if (dist > e.spec.attackRange) {
          e.worldPos.x += toPlayer.x * e.spec.speed * dt;
          e.worldPos.z += toPlayer.z * e.spec.speed * dt;
        } else if (!someoneAttacking && 0 >= e.attackCooldown) {
          e.attackSwingTimer = 0.45;
          e.attackCooldown = e.spec.cooldown;
          someoneAttacking = true;
          if (player.takeDamage(e.spec.damage) && onPlayerHit) onPlayerHit();
        } else {
          e.worldPos.x += -toPlayer.z * (e.spec.speed * 0.6) * dt;
          e.worldPos.z += toPlayer.x * (e.spec.speed * 0.6) * dt;
        }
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
      if (stage) {
        stage.resolveCollision(e.worldPos, e.spec.radius);
        stage.wrapPosition(e.worldPos);
        const rel = stage.getDelta(player.mesh.position, e.worldPos);
        e.mesh.position.set(
          player.mesh.position.x + rel.dx,
          stage.getHeightAt(player.mesh.position.x + rel.dx, player.mesh.position.z + rel.dz),
          player.mesh.position.z + rel.dz
        );
      } else {
        e.mesh.position.copy(e.worldPos);
      }
    }
    const currentAnyAggro = this.enemies.some(e => e.state !== 'dead' && e.isAggro);
    this.isAnyAggro = currentAnyAggro;
    if (typeof sound !== 'undefined') {
      sound.playBgm(currentAnyAggro ? 'fight' : 'normal');
    }
  }

  resolvePlayerCollision(playerPos, playerRadius = 0.55) {
    for (let i = 0; this.enemies.length > i; i++) {
      const e = this.enemies[i];
      if (e.state === 'dead') continue;
      const minDist = playerRadius + e.spec.radius;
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

  reset() {
    this.enemies.forEach(e => this.scene.remove(e.mesh));
    this.enemies = [];
    this.totalSpawnedCount = 0;
    this.spawnTimer = 0;
    this.isAnyAggro = false;
  }
}