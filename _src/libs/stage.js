class Stage {
  constructor(scene, worldSize = 200) {
    this.scene = scene;
    this.chunkSize = 20; // 1区画の大きさ（20m × 20m）
    // WORLD_SIZE を chunkSize（20m）の倍数に揃えて地形の継ぎ目を完全になくす
    this.chunksPerAxis = Math.max(4, Math.round(worldSize / this.chunkSize));
    this.worldSize = this.chunksPerAxis * this.chunkSize;
    this.halfWorld = this.worldSize / 2;

    this.obstacles = [];
    this.chunks = new Map();
    this.viewDistance = 3; // プレイヤー周囲何チャンク先まで表示するか（60m先まで）

    this.lastGroundSnapX = null;
    this.lastGroundSnapZ = null;

    this.createSkyAndLights();
    this.createField();

    this.update(new THREE.Vector3(0, 0, 0));
  }

  // ★ 座標を [-halfWorld, +halfWorld) の範囲にシームレスにループさせる
  wrapCoord(v) {
    return ((((v + this.halfWorld) % this.worldSize) + this.worldSize) % this.worldSize) - this.halfWorld;
  }

  wrapPosition(pos) {
    pos.x = this.wrapCoord(pos.x);
    pos.z = this.wrapCoord(pos.z);
  }

  // ★ 2点間の「ループ境界をまたいだ最短差分（dx, dz）」を返す
  getDelta(fromPos, toPos) {
    let dx = toPos.x - fromPos.x;
    let dz = toPos.z - fromPos.z;
    if (dx > this.halfWorld) dx -= this.worldSize;
    if (-this.halfWorld > dx) dx += this.worldSize;
    if (dz > this.halfWorld) dz -= this.worldSize;
    if (-this.halfWorld > dz) dz += this.worldSize;
    return { dx, dz };
  }

  // チャンク番号も 0 〜 chunksPerAxis-1 でループさせる
  wrapChunkIndex(c) {
    return ((c % this.chunksPerAxis) + this.chunksPerAxis) % this.chunksPerAxis;
  }

  // ★ ワールド座標 (x, z) の地面の高さ（WORLD_SIZE 周期で完全にループするよう設計）
  getHeightAt(x, z) {
    const k = (Math.PI * 2) / this.worldSize;
    const hill1 = Math.sin(x * k * 4) * Math.cos(z * k * 4) * 2.2;
    const hill2 = Math.sin(x * k * 2 + 1.5) * Math.sin(z * k * 2) * 2.5;
    const bump = Math.cos(x * k * 8) * Math.sin(z * k * 8) * 0.3;
    return hill1 + hill2 + bump;
  }

  pseudoRandom(x, z, seed = 0) {
    const n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  createSkyAndLights() {
    this.scene.background = new THREE.Color(0x5d8aa8);
    this.scene.fog = new THREE.Fog(0x5d8aa8, 30, 80);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff0dd, 0.75);
    this.dirLight.position.set(20, 35, 15);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.camera.left = -35;
    this.dirLight.shadow.camera.right = 35;
    this.dirLight.shadow.camera.top = 35;
    this.dirLight.shadow.camera.bottom = -35;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
  }

  createField() {
    this.groundSize = 140;
    this.groundSegments = 96;
    const geo = new THREE.PlaneGeometry(this.groundSize, this.groundSize, this.groundSegments, this.groundSegments);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0
    });

    this.groundMesh = new THREE.Mesh(geo, mat);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);
  }

  updateGroundMesh(centerX, centerZ) {
    const step = 4;
    const snapX = Math.round(centerX / step) * step;
    const snapZ = Math.round(centerZ / step) * step;

    if (snapX === this.lastGroundSnapX && snapZ === this.lastGroundSnapZ) return;
    this.lastGroundSnapX = snapX;
    this.lastGroundSnapZ = snapZ;

    this.groundMesh.position.set(snapX, 0, snapZ);

    const geo = this.groundMesh.geometry;
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; pos.count > i; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = snapX + localX;
      const worldZ = snapZ + localZ;
      const y = this.getHeightAt(worldX, worldZ);

      pos.setY(i, y);

      if (y > 1.8) {
        color.setHex(0xc2a366);
      } else if (y > -0.5) {
        color.setHex(0xa68549);
      } else {
        color.setHex(0x826532);
      }
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    pos.needsUpdate = true;
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
  }

  // 表示座標 (vx, vz) に対して、ループ後の正規チャンク番号 (wcx, wcz) のオブジェクトを生成
  generateChunk(vx, vz) {
    const key = `${vx},${vz}`;
    if (this.chunks.has(key)) return;

    const wcx = this.wrapChunkIndex(vx);
    const wcz = this.wrapChunkIndex(vz);

    const chunkGroup = new THREE.Group();
    const chunkObstacles = [];

    const rockColors = [0x8d7b68, 0x6d6860, 0x7c5c46, 0x59534c];
    const deadWoodMat = new THREE.MeshStandardMaterial({ color: 0x4e3b31, roughness: 0.95 });
    const dryShrubMat = new THREE.MeshStandardMaterial({ color: 0x556b2f, roughness: 0.9 });

    const count = 2 + Math.floor(this.pseudoRandom(wcx, wcz, 1) * 2);

    for (let i = 0; count > i; i++) {
      const rx = this.pseudoRandom(wcx, wcz, i * 10 + 2);
      const rz = this.pseudoRandom(wcx, wcz, i * 10 + 3);
      const rType = this.pseudoRandom(wcx, wcz, i * 10 + 4);
      const rSize = this.pseudoRandom(wcx, wcz, i * 10 + 5);
      const rRot = this.pseudoRandom(wcx, wcz, i * 10 + 6);

      // 現在の視界チャンク位置 (vx, vz) に配置
      const x = (vx + rx - 0.5) * this.chunkSize;
      const z = (vz + rz - 0.5) * this.chunkSize;

      // 初期スポーン地点（原点および一周後の原点周辺半径12m以内）は岩を置かない
      const wx = this.wrapCoord(x);
      const wz = this.wrapCoord(z);
      if (144 > wx * wx + wz * wz) continue;

      const y = this.getHeightAt(x, z);
      const baseColor = rockColors[Math.floor(rType * rockColors.length)];
      const rockMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.95,
        metalness: 0.02,
        flatShading: true
      });

      if (0.15 > rType) {
        const shrubGroup = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 1.6, 5), deadWoodMat);
        trunk.position.y = 0.8;
        trunk.rotation.z = (rRot - 0.5) * 0.25;
        trunk.castShadow = true;
        shrubGroup.add(trunk);

        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), dryShrubMat);
        bush.position.set(0, 1.6, 0);
        bush.scale.set(1.2, 0.7, 1.2);
        bush.castShadow = true;
        shrubGroup.add(bush);

        shrubGroup.position.set(x, y, z);
        chunkGroup.add(shrubGroup);
        chunkObstacles.push({ x: x, z: z, radius: 0.75 });

      } else if (0.6 > rType) {
        const mainSize = 1.6 + rSize * 1.2;
        const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(mainSize, 0), rockMat);
        mainRock.position.set(x, y + mainSize * 0.65, z);
        mainRock.rotation.set(rRot * 3, rRot * 5, rRot * 2);
        mainRock.castShadow = true;
        mainRock.receiveShadow = true;
        chunkGroup.add(mainRock);
        chunkObstacles.push({ x: x, z: z, radius: mainSize * 0.9 });

        for (let j = 0; 2 > j; j++) {
          const subSize = mainSize * (0.45 + rSize * 0.2);
          const subAngle = (j * Math.PI) + rRot * 3;
          const subX = x + Math.cos(subAngle) * (mainSize * 0.95);
          const subZ = z + Math.sin(subAngle) * (mainSize * 0.95);
          const subY = this.getHeightAt(subX, subZ);

          const subRock = new THREE.Mesh(new THREE.IcosahedronGeometry(subSize, 0), rockMat);
          subRock.position.set(subX, subY + subSize * 0.45, subZ);
          subRock.rotation.set(rRot * 2, rRot * 4, rRot * 3);
          subRock.castShadow = true;
          subRock.receiveShadow = true;
          chunkGroup.add(subRock);
          chunkObstacles.push({ x: subX, z: subZ, radius: subSize * 0.85 });
        }

      } else {
        const rockSize = 0.8 + rSize * 0.8;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rockSize, 0), rockMat);
        rock.position.set(x, y + rockSize * 0.5, z);
        rock.rotation.set(rRot * 4, rRot * 2, rRot * 5);
        rock.castShadow = true;
        rock.receiveShadow = true;
        chunkGroup.add(rock);
        chunkObstacles.push({ x: x, z: z, radius: rockSize * 0.85 });
      }
    }

    this.scene.add(chunkGroup);
    this.chunks.set(key, { group: chunkGroup, obstacles: chunkObstacles });
  }

  update(playerPos) {
    this.updateGroundMesh(playerPos.x, playerPos.z);

    this.dirLight.position.set(playerPos.x + 20, 35, playerPos.z + 15);
    this.dirLight.target.position.set(playerPos.x, 0, playerPos.z);

    const currentCx = Math.round(playerPos.x / this.chunkSize);
    const currentCz = Math.round(playerPos.z / this.chunkSize);
    const neededKeys = new Set();

    for (let dx = -this.viewDistance; this.viewDistance >= dx; dx++) {
      for (let dz = -this.viewDistance; this.viewDistance >= dz; dz++) {
        const vx = currentCx + dx;
        const vz = currentCz + dz;
        const key = `${vx},${vz}`;
        neededKeys.add(key);
        if (!this.chunks.has(key)) {
          this.generateChunk(vx, vz);
        }
      }
    }

    for (const [key, chunkData] of this.chunks.entries()) {
      if (!neededKeys.has(key)) {
        this.scene.remove(chunkData.group);
        this.chunks.delete(key);
      }
    }

    this.obstacles = [];
    for (const chunkData of this.chunks.values()) {
      for (let i = 0; chunkData.obstacles.length > i; i++) {
        this.obstacles.push(chunkData.obstacles[i]);
      }
    }
  }

  // ループ境界も考慮して岩や木にめり込まないよう外へ押し戻す
  resolveCollision(pos, entityRadius = 0.6) {
    for (let i = 0; this.obstacles.length > i; i++) {
      const obs = this.obstacles[i];
      const delta = this.getDelta(obs, pos);
      const dx = delta.dx;
      const dz = delta.dz;
      const minDist = obs.radius + entityRadius;
      const distSq = dx * dx + dz * dz;

      if (minDist * minDist > distSq) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const pushOut = minDist - dist;
          pos.x += (dx / dist) * pushOut;
          pos.z += (dz / dist) * pushOut;
        } else {
          pos.x += minDist;
        }
      }
    }
  }
}
