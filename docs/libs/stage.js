class Stage {
  constructor(scene, worldSize = 200) {
    this.scene = scene;
    this.chunkSize = 20;
    this.chunksPerAxis = Math.max(4, Math.round(worldSize / this.chunkSize));
    this.worldSize = this.chunksPerAxis * this.chunkSize;
    this.halfWorld = this.worldSize / 2;

    this.obstacles = [];
    this.chunks = new Map();
    this.viewDistance = 3;
    this.lastGroundSnapX = null;
    this.lastGroundSnapZ = null;

    this.createSkyAndLights();
    this.createField();
    this.update(new THREE.Vector3(0, 0, 0));
  }

  wrapCoord(v) {
    return ((((v + this.halfWorld) % this.worldSize) + this.worldSize) % this.worldSize) - this.halfWorld;
  }

  wrapPosition(pos) {
    pos.x = this.wrapCoord(pos.x);
    pos.z = this.wrapCoord(pos.z);
  }

  getDelta(fromPos, toPos) {
    let dx = toPos.x - fromPos.x;
    let dz = toPos.z - fromPos.z;
    if (dx > this.halfWorld) dx -= this.worldSize;
    if (-this.halfWorld > dx) dx += this.worldSize;
    if (dz > this.halfWorld) dz -= this.worldSize;
    if (-this.halfWorld > dz) dz += this.worldSize;
    return { dx, dz };
  }

  wrapChunkIndex(c) {
    return ((c % this.chunksPerAxis) + this.chunksPerAxis) % this.chunksPerAxis;
  }

  getHeightAt(x, z) {
    const k = (Math.PI * 2) / this.worldSize;
    return (
      Math.sin(x * k * 4) * Math.cos(z * k * 4) * 2.2 +
      Math.sin(x * k * 2 + 1.5) * Math.sin(z * k * 2) * 2.5 +
      Math.cos(x * k * 8) * Math.sin(z * k * 8) * 0.3
    );
  }

  pseudoRandom(x, z, seed = 0) {
    const n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  createSkyAndLights() {
    this.scene.background = new THREE.Color(0x5d8aa8);
    this.scene.fog = new THREE.Fog(0x5d8aa8, 30, 80);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.45));

    this.dirLight = new THREE.DirectionalLight(0xfff0dd, 0.75);
    this.dirLight.position.set(20, 35, 15);
    this.dirLight.castShadow = true;
    Object.assign(this.dirLight.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35 });
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
  }

  createField() {
    const geo = new THREE.PlaneGeometry(140, 140, 96, 96);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.0 });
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
      const y = this.getHeightAt(snapX + pos.getX(i), snapZ + pos.getZ(i));
      pos.setY(i, y);

      color.setHex(y > 1.8 ? 0xc2a366 : (y > -0.5 ? 0xa68549 : 0x826532));
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    pos.needsUpdate = true;
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
  }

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

      const x = (vx + rx - 0.5) * this.chunkSize;
      const z = (vz + rz - 0.5) * this.chunkSize;
      const wx = this.wrapCoord(x);
      const wz = this.wrapCoord(z);
      if (144 > wx * wx + wz * wz) continue;

      const y = this.getHeightAt(x, z);
      const rockMat = new THREE.MeshStandardMaterial({
        color: rockColors[Math.floor(rType * rockColors.length)],
        roughness: 0.95,
        metalness: 0.02,
        flatShading: true
      });

      if (0.15 > rType) {
        const shrub = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 1.6, 5), deadWoodMat);
        trunk.position.y = 0.8;
        trunk.rotation.z = (rRot - 0.5) * 0.25;
        trunk.castShadow = true;

        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), dryShrubMat);
        bush.position.set(0, 1.6, 0);
        bush.scale.set(1.2, 0.7, 1.2);
        bush.castShadow = true;

        shrub.add(trunk, bush);
        shrub.position.set(x, y, z);
        chunkGroup.add(shrub);
        chunkObstacles.push({ x, z, radius: 0.75 });
      } else if (0.6 > rType) {
        const mainSize = 1.6 + rSize * 1.2;
        const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(mainSize, 0), rockMat);
        mainRock.position.set(x, y + mainSize * 0.65, z);
        mainRock.rotation.set(rRot * 3, rRot * 5, rRot * 2);
        mainRock.castShadow = mainRock.receiveShadow = true;
        chunkGroup.add(mainRock);
        chunkObstacles.push({ x, z, radius: mainSize * 0.9 });

        for (let j = 0; 2 > j; j++) {
          const subSize = mainSize * (0.45 + rSize * 0.2);
          const subAngle = j * Math.PI + rRot * 3;
          const subX = x + Math.cos(subAngle) * (mainSize * 0.95);
          const subZ = z + Math.sin(subAngle) * (mainSize * 0.95);
          const subRock = new THREE.Mesh(new THREE.IcosahedronGeometry(subSize, 0), rockMat);
          subRock.position.set(subX, this.getHeightAt(subX, subZ) + subSize * 0.45, subZ);
          subRock.rotation.set(rRot * 2, rRot * 4, rRot * 3);
          subRock.castShadow = subRock.receiveShadow = true;
          chunkGroup.add(subRock);
          chunkObstacles.push({ x: subX, z: subZ, radius: subSize * 0.85 });
        }
      } else {
        const rockSize = 0.8 + rSize * 0.8;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rockSize, 0), rockMat);
        rock.position.set(x, y + rockSize * 0.5, z);
        rock.rotation.set(rRot * 4, rRot * 2, rRot * 5);
        rock.castShadow = rock.receiveShadow = true;
        chunkGroup.add(rock);
        chunkObstacles.push({ x, z, radius: rockSize * 0.85 });
      }
    }

    this.scene.add(chunkGroup);
    this.chunks.set(key, { group: chunkGroup, obstacles: chunkObstacles });
  }

  update(playerPos) {
    this.updateGroundMesh(playerPos.x, playerPos.z);
    this.dirLight.position.set(playerPos.x + 20, 35, playerPos.z + 15);
    this.dirLight.target.position.set(playerPos.x, 0, playerPos.z);

    const cx0 = Math.round(playerPos.x / this.chunkSize);
    const cz0 = Math.round(playerPos.z / this.chunkSize);
    const needed = new Set();

    for (let dx = -this.viewDistance; this.viewDistance >= dx; dx++) {
      for (let dz = -this.viewDistance; this.viewDistance >= dz; dz++) {
        const vx = cx0 + dx;
        const vz = cz0 + dz;
        const key = `${vx},${vz}`;
        needed.add(key);
        if (!this.chunks.has(key)) this.generateChunk(vx, vz);
      }
    }

    this.obstacles = [];
    for (const [key, data] of this.chunks.entries()) {
      if (!needed.has(key)) {
        this.scene.remove(data.group);
        this.chunks.delete(key);
      } else {
        this.obstacles.push(...data.obstacles);
      }
    }
  }

  resolveCollision(pos, entityRadius = 0.6) {
    for (let i = 0; this.obstacles.length > i; i++) {
      const obs = this.obstacles[i];
      const { dx, dz } = this.getDelta(obs, pos);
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
