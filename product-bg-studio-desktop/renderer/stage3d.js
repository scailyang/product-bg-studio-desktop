async function getThree() {
  try { return await import('three'); }
  catch (e) { return await import('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js'); }
}

let THREE = null;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x30343d);
  const softbox = (w, h, d, color, pos, rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    env.add(m);
  };
  softbox(9, 4, 0.1, 0xffffff, [0, 3.5, -4]);
  softbox(4, 7, 0.1, 0xe6efff, [-5, 2, 1], [0, Math.PI / 2, 0]);
  softbox(3, 6, 0.1, 0xffeed8, [5, 2, 1], [0, -Math.PI / 2, 0]);
  softbox(12, 0.1, 12, 0x6b7280, [0, -3, 0]);
  const tex = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  return tex;
}

function makeGradientTexture(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSweepGeometry() {
  const profile = [];
  for (let i = 0; i <= 12; i++) profile.push([8 - i * (10 / 12), 0]);
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI / 2;
    profile.push([-2 - 3 * Math.sin(a), 3 - 3 * Math.cos(a)]);
  }
  profile.push([-5, 10]);
  const xs = [-14, 14];
  const pos = [], uv = [], idx = [];
  for (let j = 0; j < profile.length; j++) {
    const [z, y] = profile[j];
    const v = 1 - j / (profile.length - 1);
    for (let i = 0; i < 2; i++) {
      pos.push(xs[i], y, z);
      uv.push(i, v);
    }
    if (j > 0) {
      const a = (j - 1) * 2, b = a + 1, c = j * 2, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeSilhouetteTexture(cutout, lightAngle, blurPx) {
  const sil = document.createElement('canvas');
  sil.width = cutout.width; sil.height = cutout.height;
  const sctx = sil.getContext('2d');
  sctx.drawImage(cutout, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#000000';
  sctx.fillRect(0, 0, sil.width, sil.height);

  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.filter = 'blur(' + Math.round(blurPx) + 'px)';
  ctx.translate(256, 256);
  ctx.rotate(lightAngle * DEG * 0.35);
  ctx.scale(1, 0.52);
  const s = Math.min(430 / sil.width, 430 / sil.height);
  ctx.drawImage(sil, -sil.width * s / 2, -sil.height * s / 2, sil.width * s, sil.height * s);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function createStage3D() {
  THREE = await getThree();
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true
  });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = makeStudioEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xfff8f0, 1.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4;
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 25;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdbeafe, 0.5);
  rim.position.set(-4, 4, -3);
  scene.add(rim);

  const sweepMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.94, metalness: 0, side: THREE.DoubleSide
  });
  const sweep = new THREE.Mesh(makeSweepGeometry(), sweepMat);
  sweep.position.y = -0.02;
  sweep.receiveShadow = true;
  scene.add(sweep);

  const content = new THREE.Group();
  scene.add(content);

  let pedestalMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.88, metalness: 0.02 });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.28, 72), pedestalMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  content.add(pedestal);

  const silMat = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, opacity: 0.28
  });
  const silShadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), silMat);
  silShadow.rotation.x = -Math.PI / 2;
  content.add(silShadow);
  let silTex = null;

  const photoGroup = new THREE.Group();
  content.add(photoGroup);
  let photoTex = null;
  let photoLayers = [];
  let photoAspect = 1;
  let photoHeight = 2;

  const modelGroup = new THREE.Group();
  modelGroup.visible = false;
  content.add(modelGroup);
  let sourceMode = 'photo';

  let currentStyle = '', currentMaterial = '', currentPedestalColor = '';
  let azimuth = 0, elevation = 16, zoom = 1;
  const DEG90 = Math.PI / 2;

  function setPedestalMaterial(preset, color) {
    pedestalMat.dispose();
    const c = new THREE.Color(color);
    if (preset === 'acrylic') {
      pedestalMat = new THREE.MeshPhysicalMaterial({
        color: c, roughness: 0.14, metalness: 0, transmission: 0.55,
        thickness: 0.6, ior: 1.45, transparent: true, opacity: 0.9, clearcoat: 0.9
      });
    } else if (preset === 'metal') {
      pedestalMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.24, metalness: 0.86 });
    } else if (preset === 'satin') {
      pedestalMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.34, metalness: 0.12 });
    } else {
      pedestalMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0.02 });
    }
    pedestal.material = pedestalMat;
  }

  function rebuildPedestal(style, width, height) {
    if (style === currentStyle) return;
    currentStyle = style;
    pedestal.geometry.dispose();
    if (style === 'box') pedestal.geometry = new THREE.BoxGeometry(width, height, width * 0.78);
    else if (style === 'disc') pedestal.geometry = new THREE.CylinderGeometry(width / 2, width / 2 * 0.98, 0.06, 72);
    else pedestal.geometry = new THREE.CylinderGeometry(width / 2, width / 2 * 0.96, height, 72);
    pedestal.visible = style !== 'none';
  }

  function buildPhotoLayers(cutout, thickness) {
    for (const l of photoLayers) {
      l.geometry.dispose(); l.material.dispose();
      photoGroup.remove(l);
    }
    photoLayers = [];
    if (photoTex) photoTex.dispose();
    photoTex = new THREE.CanvasTexture(cutout);
    photoTex.colorSpace = THREE.SRGBColorSpace;
    photoTex.minFilter = THREE.LinearFilter;
    photoAspect = cutout.width / Math.max(1, cutout.height);
    photoHeight = 2.0;

    const count = clamp(Math.round(thickness * 70), 1, 22);
    const geo = new THREE.PlaneGeometry(photoHeight * photoAspect, photoHeight);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 1 : i / (count - 1);
      const shade = 0.7 + 0.3 * t;
      const mat = new THREE.MeshBasicMaterial({
        map: photoTex,
        color: new THREE.Color(shade, shade, shade),
        transparent: true,
        alphaTest: 0.04,
        side: THREE.DoubleSide,
        depthWrite: i === count - 1
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.z = (t - 0.5) * thickness;
      mesh.castShadow = i === count - 1;
      photoGroup.add(mesh);
      photoLayers.push(mesh);
    }
  }

  function applyLightPreset(preset, angle, strength) {
    const a = angle * DEG;
    const s = strength;
    key.position.set(Math.sin(a) * 6, 7.5, Math.cos(a) * 6);
    if (preset === 'side') {
      key.color.set(0xfff3e0); key.intensity = s * 1.35;
      ambient.intensity = 0.55; rim.color.set(0xc7d2fe); rim.intensity = 0.7;
      rim.position.set(-5, 3, -2);
    } else if (preset === 'warm') {
      key.color.set(0xffd9a8); key.intensity = s * 1.15;
      ambient.intensity = 0.85; rim.color.set(0xffe8cc); rim.intensity = 0.55;
      rim.position.set(-4, 4, 2);
    } else if (preset === 'tech') {
      key.color.set(0xe0f2fe); key.intensity = s * 1.1;
      ambient.intensity = 0.72; rim.color.set(0x60a5fa); rim.intensity = 1.05;
      rim.position.set(-5, 4, -4);
    } else {
      key.color.set(0xfff8f0); key.intensity = s;
      ambient.intensity = 0.9 + s * 0.08; rim.color.set(0xdbeafe); rim.intensity = 0.45;
      rim.position.set(-4, 4, -3);
    }
  }

  function applyBackground(bgMode, color, gradA, gradB) {
    if (bgMode === 'transparent') {
      sweep.visible = false;
      return;
    }
    sweep.visible = true;
    if (sweepMat.map) sweepMat.map.dispose();
    if (bgMode === 'gradient') {
      sweepMat.map = makeGradientTexture(gradB, gradA);
      sweepMat.color.set(0xffffff);
    } else {
      sweepMat.map = null;
      sweepMat.color.set(color);
    }
    sweepMat.needsUpdate = true;
  }

  function render(cutout, o) {
    const w = Math.max(64, Math.round(o.width));
    const h = Math.max(64, Math.round(o.height));
    const style = o.pedestal || 'cylinder';
    const pw = o.pedestalWidth, ph = o.pedestalHeight;
    const matPreset = o.pedestalMaterial || 'matte';
    const matColor = o.pedestalColor || '#e5e7eb';
    if (matPreset !== currentMaterial || matColor !== currentPedestalColor) {
      setPedestalMaterial(matPreset, matColor);
      currentMaterial = matPreset;
      currentPedestalColor = matColor;
    }
    rebuildPedestal(style, pw, ph);
    const topY = style === 'none' ? 0 : (style === 'disc' ? 0.06 : ph);
    const baseY = style === 'none' ? 0 : -topY;
    pedestal.position.set(0, baseY + topY / 2, 0);

    applyBackground(o.bgMode, o.bgColor, o.gradA, o.gradB);
    applyLightPreset(o.lightPreset, o.lightAngle, o.lightStrength);

    sourceMode = o.sourceMode === 'model' && modelGroup.children.length ? 'model' : 'photo';
    photoGroup.visible = sourceMode === 'photo';
    modelGroup.visible = sourceMode === 'model';

    if (sourceMode === 'photo' && cutout) {
      buildPhotoLayers(cutout, o.thickness || 0);
      const scale = o.productScale || 1;
      photoGroup.scale.setScalar(scale);
      photoGroup.position.set(0, topY + (photoHeight * scale) / 2 + 0.02 + (o.offsetY || 0), 0);
      photoGroup.rotation.set((o.tiltX || 0) * DEG, (o.tiltY || 0) * DEG, 0);

      if (silTex) silTex.dispose();
      silTex = makeSilhouetteTexture(cutout, o.lightAngle || 0, 14 + (o.shadowStrength || 0.35) * 22);
      silMat.map = silTex;
      silMat.opacity = (o.shadowStrength || 0.35) * 0.9;
      silMat.needsUpdate = true;
      const sw = photoHeight * photoAspect * scale * 1.15;
      const sh = 1.5 * scale;
      silShadow.scale.set(sw / 2, sh / 2, 1);
      const la = (o.lightAngle || 0) * DEG;
      silShadow.position.set(-Math.sin(la) * sw * 0.22, topY + 0.005, Math.cos(la) * sh * 0.16);
      silShadow.visible = (o.shadowStrength || 0.35) > 0.01;
    }
    modelGroup.position.y = topY + 0.01 + (o.offsetY || 0);

    const box = new THREE.Box3().setFromObject(content);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const elev = elevation * DEG, az = azimuth * DEG;
    const vFov = camera.fov * DEG;
    const aspect = w / h;
    let dist = Math.max(
      (size.y * 0.5) / Math.tan(vFov / 2),
      (size.x * 0.5) / (Math.tan(vFov / 2) * aspect)
    ) * 1.38 + size.z * 0.5;
    dist = Math.max(3.2, dist) * clamp(zoom, 0.6, 1.8);
    camera.aspect = aspect;
    camera.position.set(
      center.x + dist * Math.cos(elev) * Math.sin(az),
      center.y + dist * Math.sin(elev),
      center.z + dist * Math.cos(elev) * Math.cos(az)
    );
    camera.lookAt(center);
    camera.updateProjectionMatrix();

    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    return renderer.domElement;
  }

  function orbitBy(dx, dy, isModel) {
    const azLimit = isModel ? 180 : 48;
    azimuth = clamp(azimuth - dx * 0.35, -azLimit, azLimit);
    elevation = clamp(elevation + dy * 0.25, 2, 52);
    return { azimuth, elevation };
  }

  function setView(az, el) {
    azimuth = az;
    elevation = clamp(el, 2, 52);
  }

  function setZoom(z) { zoom = clamp(z, 0.6, 1.8); }
  function getView() { return { azimuth, elevation, zoom }; }

  async function loadGLB(fileOrUrl) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const url = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
    const gltf = await loader.loadAsync(url);
    if (typeof fileOrUrl !== 'string') URL.revokeObjectURL(url);
    while (modelGroup.children.length) modelGroup.remove(modelGroup.children[0]);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 2.0 / Math.max(0.001, size.x, size.y, size.z);
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    modelGroup.add(root);
    sourceMode = 'model';
    return modelGroup;
  }

  function dispose() {
    if (photoTex) photoTex.dispose();
    if (silTex) silTex.dispose();
    if (sweepMat.map) sweepMat.map.dispose();
    renderer.dispose();
  }

  return { render, orbitBy, setView, setZoom, getView, loadGLB, dispose };
}
