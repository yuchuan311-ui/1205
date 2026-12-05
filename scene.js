// 用來存放所有會移動的 NPC（行人與腳踏車騎士）的陣列
let movers = [];
// 用來存放平台與橋面的可點擊碰撞網格，供滑鼠射線偵測落點
let walkableMeshes = [];
// 用來存放玩家角色狀態與關節群組的物件
let playerState = null;
// 地面點擊目標指示環網格
let targetMarker = null;

// 建立整個 3D 場景的函式，接收 Three.js 的 scene 物件
function buildScene(scene) {
  // 清空舊陣列與狀態，避免重複建置時殘留
  movers = [];
  walkableMeshes = [];
  playerState = null;
  targetMarker = null;

  // 1. 建立淡藍色水面
  // 建立一個巨大的平面幾何體（寬 300、深 300）
  const waterGeo = new THREE.PlaneGeometry(300, 300);
  // 建立帶有微弱反光質感的淡藍色材質
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x88d4f2, // 淡藍色
    roughness: 0.2,  // 較低的粗糙度，呈現水面微光
    metalness: 0.1   // 微量金屬感增加反射效果
  });
  // 結合幾何體與材質建立水面網格
  const water = new THREE.Mesh(waterGeo, waterMat);
  // 將平面繞 X 軸旋轉 -90 度，使其水平躺平
  water.rotation.x = -Math.PI / 2;
  // 設定水面高度在 Y = -0.6，讓平台看起來浮在水上
  water.position.y = -0.6;
  // 允許水面接收其他物體投射的柔和陰影
  water.receiveShadow = true;
  // 將水面加入場景中
  scene.add(water);
  // 亦加入可點擊網格清單作為備援落點
  walkableMeshes.push(water);

  // 2. 產生黃黑斜條紋貼圖（用於平台側面）
  // 呼叫自訂函式動態繪製 Canvas 紋理
  const stripeTexture = createHazardStripeTexture();

  // 3. 建立 3 塊方形平台
  // 定義三塊平台的中心座標與尺寸（寬、高、深）
  const platforms = [
    { x: -16, z: 4, w: 14, h: 1.2, d: 14 },  // 左側平台
    { x: 0, z: 0, w: 14, h: 1.2, d: 14 },    // 中央主平台
    { x: 16, z: -4, w: 14, h: 1.2, d: 14 }  // 右側平台
  ];

  // 逐一建立每一塊平台
  platforms.forEach((p) => {
    // 建立平台方塊幾何體
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    // 平台頂部與底部使用淺灰白色材質
    const topBottomMat = new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.8 });
    // 平台四個側面使用黃黑斜條紋貼圖材質
    const sideMat = new THREE.MeshStandardMaterial({ map: stripeTexture, roughness: 0.7 });
    // BoxGeometry 的六個面材質順序：[右, 左, 上, 下, 前, 後]
    const materials = [sideMat, sideMat, topBottomMat, topBottomMat, sideMat, sideMat];
    // 建立平台網格物件
    const mesh = new THREE.Mesh(geo, materials);
    // 設定平台位置（Y = 0 讓頂面剛好在 Y = 0.6）
    mesh.position.set(p.x, 0, p.z);
    // 開啟投射陰影
    mesh.castShadow = true;
    // 開啟接收陰影
    mesh.receiveShadow = true;
    // 加入場景
    scene.add(mesh);
    // 加入可點擊平台清單
    walkableMeshes.push(mesh);
  });

  // 4. 建立連接平台間的黃色欄杆橋樑
  // 第一座橋：連接左側平台 (-16, 4) 到中央平台 (0, 0)
  createBridge(scene, -9, 2, 0, 0, 3.2, 2.8);
  // 第二座橋：連接中央平台 (0, 0) 到右側平台 (16, -4)
  createBridge(scene, 9, -2, 0, 0, 3.2, 2.8);

  // 5. 在 3 塊平台上配置低多邊形樹木（包含綠色與紫色樹冠）
  // 左側平台上的樹木
  createLowPolyTree(scene, -20, 0.6, 8, false);  // 綠色樹
  createLowPolyTree(scene, -19, 0.6, 0, true);   // 紫色樹
  createLowPolyTree(scene, -13, 0.6, 8, false);  // 綠色樹
  // 中央平台上的樹木
  createLowPolyTree(scene, -4, 0.6, -4.5, true); // 紫色樹
  createLowPolyTree(scene, 4, 0.6, 4.5, false);  // 綠色樹
  // 右側平台上的樹木
  createLowPolyTree(scene, 13, 0.6, -8, false);  // 綠色樹
  createLowPolyTree(scene, 20, 0.6, -1, true);   // 紫色樹
  createLowPolyTree(scene, 19, 0.6, -8, false);  // 綠色樹

  // 6. 在平台上配置長椅與路燈
  // 左側平台長椅與路燈
  createBench(scene, -16, 0.6, 7.5, 0);          // 面向前方長椅
  createStreetLamp(scene, -12, 0.6, 1);          // 橋頭旁路燈
  // 中央平台長椅與路燈
  createBench(scene, 0, 0.6, -4.5, 0);           // 中央上方長椅
  createStreetLamp(scene, -4.5, 0.6, 3.5);       // 左下路燈
  createStreetLamp(scene, 4.5, 0.6, -3.5);       // 右上路燈
  // 右側平台長椅與路燈
  createBench(scene, 16, 0.6, -7.5, 0);          // 右側上方長椅
  createStreetLamp(scene, 12, 0.6, -1);          // 橋頭旁路燈

  // 7. 建立滑鼠點擊目標落點指示環
  const markerGeo = new THREE.RingGeometry(0.25, 0.42, 24);
  markerGeo.rotateX(-Math.PI / 2);
  const markerMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  targetMarker = new THREE.Mesh(markerGeo, markerMat);
  targetMarker.visible = false;
  scene.add(targetMarker);

  // 8. 建立玩家角色（預設在中央平台，可由面板自訂外觀與暱稱，並以滑鼠點擊移動）
  initPlayerCharacter(scene, new THREE.Vector3(0, 0.6, 1.5), {
    nickname: '玩家',
    shirtColor: 0x2563eb,
    hairColor: 0x1e293b,
    hasHat: true,
    hasBackpack: true,
    hasPet: true
  });

  // 9. 建立來回移動的 NPC 行人與騎腳踏車的人
  createCyclist(scene, new THREE.Vector3(-20, 0.6, 5), new THREE.Vector3(20, 0.6, -5), 0.06, {
    shirtColor: 0x3b82f6,
    hairColor: 0x1e293b,
    hasHat: true,
    hasBackpack: true,
    hasPet: false
  });
  createCyclist(scene, new THREE.Vector3(19, 0.6, -2), new THREE.Vector3(-3, 0.6, 2), 0.05, {
    shirtColor: 0x10b981,
    hairColor: 0x5c3a21,
    hasHat: false,
    hasBackpack: true,
    hasPet: false
  });
  createPedestrian(scene, new THREE.Vector3(-18, 0.6, 2), new THREE.Vector3(3, 0.6, -1), 0.025, {
    shirtColor: 0xff6b6b,
    hairColor: 0x7c2d12,
    hasHat: true,
    hasBackpack: false,
    hasPet: false
  });
  createPedestrian(scene, new THREE.Vector3(14, 0.6, -6), new THREE.Vector3(18, 0.6, -2), 0.02, {
    shirtColor: 0x4ecdc4,
    hairColor: 0xd97706,
    hasHat: false,
    hasBackpack: true,
    hasPet: false
  });
  createPedestrian(scene, new THREE.Vector3(-3, 0.6, 4), new THREE.Vector3(4, 0.6, 3), 0.022, {
    shirtColor: 0xffd166,
    hairColor: 0x0f172a,
    hasHat: true,
    hasBackpack: true,
    hasPet: false
  });
}

// 動態繪製黃黑斜條紋紋理的輔助函式
function createHazardStripeTexture() {
  // 建立一個 HTML5 Canvas 元素
  const canvas = document.createElement('canvas');
  // 設定貼圖解析度寬度
  canvas.width = 256;
  // 設定貼圖解析度高度
  canvas.height = 64;
  // 取得 2D 繪圖上下文
  const ctx = canvas.getContext('2d');
  // 先將整個背景填滿亮黃色
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // 設定斜條紋為深黑灰色
  ctx.fillStyle = '#1e293b';
  // 使用迴圈繪製多條平行四邊形斜線
  for (let i = -64; i < canvas.width + 64; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - 16, canvas.height);
    ctx.lineTo(i - 32, canvas.height);
    ctx.closePath();
    ctx.fill();
  }
  // 將 Canvas 轉換為 Three.js 紋理
  const texture = new THREE.CanvasTexture(canvas);
  // 設定水平方向重複貼圖
  texture.wrapS = THREE.RepeatWrapping;
  // 設定垂直方向重複貼圖
  texture.wrapT = THREE.RepeatWrapping;
  // 設定水平重複次數讓斜紋比例適中
  texture.repeat.set(6, 1);
  // 回傳紋理物件
  return texture;
}

// 建立帶有黃色欄杆的連接橋樑函式
function createBridge(scene, x, z, targetX, targetZ, length, width) {
  // 建立一個群組容納橋面與兩側欄杆
  const bridgeGroup = new THREE.Group();
  // 計算橋樑的旋轉角度（對齊平台連線方向，此處約 -14 度）
  const angle = Math.atan2(-4, 16);

  // 建立木質感橋面方塊
  const deckGeo = new THREE.BoxGeometry(length, 0.25, width);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.55;
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);
  // 將橋面加入可點擊網格
  walkableMeshes.push(deck);

  // 黃色欄杆材質
  const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  // 欄杆扶手幾何體（前後兩側各一根）
  const railGeo = new THREE.BoxGeometry(length, 0.12, 0.12);
  // 欄杆立柱幾何體
  const postGeo = new THREE.BoxGeometry(0.12, 0.8, 0.12);

  // 建立前後兩側的欄杆與立柱
  [-width / 2 + 0.1, width / 2 - 0.1].forEach((zOffset) => {
    // 橫向扶手
    const topRail = new THREE.Mesh(railGeo, railMat);
    topRail.position.set(0, 1.35, zOffset);
    topRail.castShadow = true;
    bridgeGroup.add(topRail);

    // 兩端與中間共三根立柱
    [-length / 2 + 0.2, 0, length / 2 - 0.2].forEach((xOffset) => {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(xOffset, 0.95, zOffset);
      post.castShadow = true;
      bridgeGroup.add(post);
    });
  });

  // 設定橋樑群組的世界座標與旋轉角度
  bridgeGroup.position.set(x, 0, z);
  bridgeGroup.rotation.y = -angle;
  // 加入場景
  scene.add(bridgeGroup);
}

// 建立低多邊形樹木（圓柱樹幹 ＋ 三顆大小不同的綠色或紫色多面體球）
function createLowPolyTree(scene, x, y, z, isPurple) {
  // 建立樹木群組
  const tree = new THREE.Group();

  // 建立圓柱樹幹（上細下粗，8 邊形低多邊形質感）
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 1.8, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // 根據參數決定樹葉為綠色系或紫色系
  const colors = isPurple
    ? [0x9333ea, 0xa855f7, 0x7e22ce]  // 三種深淺不同的紫色
    : [0x22c55e, 0x16a34a, 0x4ade80]; // 三種深淺不同的綠色

  // 定義三顆大小與位置不同的二十面體球（IcosahedronGeometry 呈現低多邊形切面）
  const foliageSpecs = [
    { r: 1.15, pos: [0, 2.3, 0], color: colors[0] },       // 底部最大顆樹冠
    { r: 0.85, pos: [0.55, 2.8, 0.35], color: colors[1] }, // 中型側邊樹冠
    { r: 0.65, pos: [-0.45, 3.2, -0.25], color: colors[2] } // 頂部最小顆樹冠
  ];

  // 依序建立三顆多面體球並加入樹群組
  foliageSpecs.forEach((spec) => {
    // 細分度設為 0，保留明顯的三角形低多邊形切面
    const geo = new THREE.IcosahedronGeometry(spec.r, 0);
    // flatShading: true 讓每個三角面呈現獨立光影
    const mat = new THREE.MeshStandardMaterial({ color: spec.color, flatShading: true });
    const leaf = new THREE.Mesh(geo, mat);
    leaf.position.set(...spec.pos);
    // 隨機旋轉一點角度讓每棵樹看起來更自然
    leaf.rotation.set(Math.random(), Math.random(), 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    tree.add(leaf);
  });

  // 設定樹木位置並加入場景
  tree.position.set(x, y, z);
  scene.add(tree);
}

// 用方塊拼出低多邊形長椅
function createBench(scene, x, y, z, rotY) {
  // 建立長椅群組
  const bench = new THREE.Group();
  // 木頭椅面與椅背材質
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
  // 深色金屬椅腳材質
  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });

  // 椅座方塊
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.8), woodMat);
  seat.position.y = 0.5;
  seat.castShadow = true;
  seat.receiveShadow = true;
  bench.add(seat);

  // 椅背方塊
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.15), woodMat);
  back.position.set(0, 0.85, -0.32);
  back.rotation.x = -0.15; // 椅背微微向後傾斜
  back.castShadow = true;
  bench.add(back);

  // 左右兩側椅腳方塊
  [-0.85, 0.85].forEach((xOff) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.7), legMat);
    leg.position.set(xOff, 0.25, 0);
    leg.castShadow = true;
    bench.add(leg);
  });

  // 設定長椅位置與朝向
  bench.position.set(x, y, z);
  bench.rotation.y = rotY;
  scene.add(bench);
}

// 用圓柱與球體拼出低多邊形路燈
function createStreetLamp(scene, x, y, z) {
  // 建立路燈群組
  const lamp = new THREE.Group();
  // 深灰金屬燈柱材質
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  // 發光暖黃色燈泡球體材質
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15, // 自發光顏色
    emissiveIntensity: 0.8
  });

  // 圓柱形燈座底座
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 0.4, 8), poleMat);
  base.position.y = 0.2;
  base.castShadow = true;
  lamp.add(base);

  // 細長圓柱形燈桿
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.4, 8), poleMat);
  pole.position.y = 1.9;
  pole.castShadow = true;
  lamp.add(pole);

  // 頂部低多邊形球體燈罩
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), bulbMat);
  bulb.position.y = 3.7;
  lamp.add(bulb);

  // 設定路燈位置並加入場景
  lamp.position.set(x, y, z);
  scene.add(lamp);
}

// 建立膠囊幾何體的輔助函式（由中間圓柱與上下半球體組合而成，總高 = cylinderLength + 2 * radius）
function createCapsuleGeometry(radius, cylinderLength, radialSegments = 10) {
  // 合併上下半球與中間圓柱的頂點與三角形索引
  const positions = [];
  const normals = [];
  const indices = [];

  // 取得上下半球與圓柱幾何體
  const topCap = new THREE.SphereGeometry(radius, radialSegments, radialSegments / 2, 0, Math.PI * 2, 0, Math.PI / 2);
  topCap.translate(0, cylinderLength / 2, 0);

  const botCap = new THREE.SphereGeometry(radius, radialSegments, radialSegments / 2, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  botCap.translate(0, -cylinderLength / 2, 0);

  const cyl = new THREE.CylinderGeometry(radius, radius, cylinderLength, radialSegments, 1, true);

  // 將各部件幾何體合併進單一 BufferGeometry
  const parts = [topCap, cyl, botCap];
  let vertexOffset = 0;

  parts.forEach((part) => {
    const posAttr = part.attributes.position;
    const normAttr = part.attributes.normal;

    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
    }

    if (part.index) {
      for (let i = 0; i < part.index.count; i++) {
        indices.push(part.index.getX(i) + vertexOffset);
      }
    } else {
      for (let i = 0; i < posAttr.count; i++) {
        indices.push(i + vertexOffset);
      }
    }
    vertexOffset += posAttr.count;
  });

  const capsuleGeo = new THREE.BufferGeometry();
  capsuleGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  capsuleGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  capsuleGeo.setIndex(indices);
  return capsuleGeo;
}

// 建立一隻跟隨角色的低多邊形小寵物（球頭＋膠囊身體＋四隻小腳關節）
function createPetGroup() {
  const petGroup = new THREE.Group();
  const petColor = 0xf59e0b; // 溫暖橘黃色寵物毛色
  const earColor = 0x92400e; // 深棕耳朵與尾巴顏色
  const petMat = new THREE.MeshStandardMaterial({ color: petColor, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({ color: earColor, flatShading: true });

  // 寵物頭部球體
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), petMat);
  head.position.set(0.28, 0.34, 0);
  head.castShadow = true;
  petGroup.add(head);

  // 寵物耳朵方塊
  const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.12), accentMat);
  ear.position.set(0.24, 0.5, 0.08);
  ear.castShadow = true;
  petGroup.add(ear);

  // 寵物膠囊身體（橫向放置）
  const bodyGeo = createCapsuleGeometry(0.14, 0.34, 8);
  const body = new THREE.Mesh(bodyGeo, petMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  petGroup.add(body);

  // 寵物尾巴膠囊
  const tailGeo = createCapsuleGeometry(0.05, 0.18, 6);
  const tail = new THREE.Mesh(tailGeo, accentMat);
  tail.rotation.z = Math.PI / 3;
  tail.position.set(-0.26, 0.34, 0);
  tail.castShadow = true;
  petGroup.add(tail);

  // 建立寵物四隻腳關節群組
  const legGeo = createCapsuleGeometry(0.05, 0.12, 6);
  const legPivots = [];
  const legCoords = [
    [0.12, 0.14, 0.09],
    [0.12, 0.14, -0.09],
    [-0.12, 0.14, 0.09],
    [-0.12, 0.14, -0.09]
  ];

  legCoords.forEach(([lx, ly, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const legMesh = new THREE.Mesh(legGeo, accentMat);
    legMesh.position.y = -0.07;
    legMesh.castShadow = true;
    pivot.add(legMesh);
    petGroup.add(pivot);
    legPivots.push(pivot);
  });

  return { group: petGroup, legs: legPivots };
}

// 建立玩家頭頂暱稱文字 Sprite 精靈
function createNicknameSprite(nickname) {
  const text = (nickname && nickname.trim()) ? nickname.trim() : '玩家';
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  // 繪製圓角半透明背景膠囊
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(24, 10, 208, 44, 22);
  ctx.fill();

  // 繪製暱稱文字
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);

  const texture = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.4, 1);
  sprite.position.set(0, 1.95, 0);
  return sprite;
}

// 建立符合 1:1.5 頭身比例、球頭＋膠囊身體與手腳關節群組的角色模型
// 角色正面朝向 +Z 軸，方便統一計算移動方向與關節前後擺動
function buildCharacterRig(options = {}) {
  // 合併預設外觀設定與傳入的自訂參數
  const cfg = {
    shirtColor: options.shirtColor || 0x3b82f6, // 上衣顏色
    hairColor: options.hairColor || 0x1e293b,   // 頭髮顏色
    hasHat: Boolean(options.hasHat),            // 是否戴帽子
    hasBackpack: Boolean(options.hasBackpack),  // 是否背背包
    hasPet: Boolean(options.hasPet),             // 是否帶寵物
    nickname: options.nickname || ''            // 玩家暱稱（若有則顯示頭頂標籤）
  };

  // 建立角色主群組
  const charGroup = new THREE.Group();

  // 定義頭身比例 1:1.5
  // 頭部半徑 headRadius = 0.24 -> 頭部直徑（頭高）為 0.48
  const headRadius = 0.24;
  const headDiameter = headRadius * 2; // 0.48
  // 身體膠囊總長度為頭高的 1.5 倍（0.48 * 1.5 = 0.72）
  const bodyTotalLength = headDiameter * 1.5; // 0.72
  const bodyRadius = 0.17;
  // 膠囊圓柱段長度 = 總長 - 直徑（0.72 - 0.34 = 0.38）
  const bodyCylLength = Math.max(0.08, bodyTotalLength - bodyRadius * 2);

  // 定義材質
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirtColor, flatShading: true });
  const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, flatShading: true });

  // 腿部膠囊尺寸（半徑 0.075，圓柱段 0.32）
  const legRadius = 0.075;
  const legCylLength = 0.32;
  const legTotalLength = legCylLength + legRadius * 2; // 0.47

  // 計算各部位高度位置（腳底貼齊 Y = 0）
  const hipY = legTotalLength; // 髖關節高度
  const bodyCenterY = hipY + bodyTotalLength * 0.45; // 膠囊身體中心高度
  const shoulderY = bodyCenterY + bodyCylLength * 0.42; // 肩膀關節高度
  const headCenterY = bodyCenterY + bodyTotalLength * 0.5 + headRadius * 0.85; // 頭部球體中心高度

  // 1. 建立膠囊身體
  const bodyGeo = createCapsuleGeometry(bodyRadius, bodyCylLength, 10);
  const bodyMesh = new THREE.Mesh(bodyGeo, shirtMat);
  bodyMesh.position.set(0, bodyCenterY, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  charGroup.add(bodyMesh);

  // 2. 建立頭部球體與頭髮
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headCenterY, 0);

  const headMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(headRadius, 1), skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 頭髮球蓋（覆蓋頭頂與後腦勺）
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(headRadius * 1.04, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairMesh.position.set(0, 0.02, -0.02);
  hairMesh.rotation.x = -0.25;
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);

  // 3. 若啟用戴帽子，加上低多邊形帽簷與帽頂
  if (cfg.hasHat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xf97316, flatShading: true });
    // 帽頂圓柱
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), hatMat);
    hatCrown.position.set(0, headRadius + 0.03, 0);
    hatCrown.castShadow = true;
    headGroup.add(hatCrown);

    // 向前延伸的帽簷方塊
    const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.22), hatMat);
    hatBrim.position.set(0, headRadius - 0.01, 0.16);
    hatBrim.castShadow = true;
    headGroup.add(hatBrim);
  }

  charGroup.add(headGroup);

  // 4. 若啟用背背包，在背後（-Z 方向）加上膠囊背包
  if (cfg.hasBackpack) {
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, flatShading: true });
    const bagGeo = createCapsuleGeometry(0.12, 0.24, 8);
    const backpack = new THREE.Mesh(bagGeo, bagMat);
    backpack.position.set(0, bodyCenterY + 0.04, -bodyRadius - 0.07);
    backpack.castShadow = true;
    charGroup.add(backpack);
  }

  // 5. 建立手臂關節群組（左臂與右臂，繞 X 軸前後擺動）
  const armRadius = 0.06;
  const armCylLength = 0.28;
  const armGeo = createCapsuleGeometry(armRadius, armCylLength, 8);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(bodyRadius + armRadius * 0.85, shoulderY, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  leftArmMesh.position.set(0, -(armCylLength / 2 + armRadius * 0.5), 0);
  leftArmMesh.castShadow = true;
  leftArmPivot.add(leftArmMesh);
  charGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-(bodyRadius + armRadius * 0.85), shoulderY, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rightArmMesh.position.set(0, -(armCylLength / 2 + armRadius * 0.5), 0);
  rightArmMesh.castShadow = true;
  rightArmPivot.add(rightArmMesh);
  charGroup.add(rightArmPivot);

  // 6. 建立雙腿關節群組（左腿與右腿，繞 X 軸前後擺動）
  const legGeo = createCapsuleGeometry(legRadius, legCylLength, 8);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0.1, hipY, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.set(0, -(legCylLength / 2 + legRadius * 0.5), 0);
  leftLegMesh.castShadow = true;
  leftLegPivot.add(leftLegMesh);
  charGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(-0.1, hipY, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.set(0, -(legCylLength / 2 + legRadius * 0.5), 0);
  rightLegMesh.castShadow = true;
  rightLegPivot.add(rightLegMesh);
  charGroup.add(rightLegPivot);

  // 7. 若有提供暱稱，建立頭頂暱稱標籤
  let nameSprite = null;
  if (cfg.nickname) {
    nameSprite = createNicknameSprite(cfg.nickname);
    charGroup.add(nameSprite);
  }

  // 8. 若啟用帶寵物，建立寵物群組
  let petData = null;
  if (cfg.hasPet) {
    petData = createPetGroup();
  }

  return {
    group: charGroup,
    leftArm: leftArmPivot,
    rightArm: rightArmPivot,
    leftLeg: leftLegPivot,
    rightLeg: rightLegPivot,
    nameSprite: nameSprite,
    pet: petData
  };
}

// 初始化或更新玩家角色（保留目前位置與移動目標）
function initPlayerCharacter(scene, initialPos, options = {}) {
  let currentPos = initialPos.clone();
  let targetPos = null;
  let yaw = 0;

  if (playerState) {
    currentPos = playerState.group.position.clone();
    targetPos = playerState.targetPos ? playerState.targetPos.clone() : null;
    yaw = playerState.yaw;
    scene.remove(playerState.group);
    if (playerState.pet) {
      scene.remove(playerState.pet.group);
    }
  }

  const rig = buildCharacterRig(options);
  rig.group.position.copy(currentPos);
  rig.group.rotation.y = yaw;
  scene.add(rig.group);

  if (rig.pet) {
    rig.pet.group.position.copy(currentPos);
    scene.add(rig.pet.group);
  }

  playerState = {
    group: rig.group,
    leftArm: rig.leftArm,
    rightArm: rig.rightArm,
    leftLeg: rig.leftLeg,
    rightLeg: rig.rightLeg,
    nameSprite: rig.nameSprite,
    pet: rig.pet,
    targetPos: targetPos,
    speed: 0.08,
    yaw: yaw,
    options: Object.assign({}, options)
  };
}

// 設定玩家角色要移動到的目標地點（由 sketch.js 滑鼠點擊呼叫）
function setPlayerMoveTarget(worldPoint) {
  if (!playerState) return;
  // 若點在平台或橋面上，高度維持在平台頂面 Y = 0.6；若點在水面上，則調整為水面高度 Y = -0.6
  const destY = worldPoint.y > 0.1 ? 0.6 : -0.6;
  playerState.targetPos = new THREE.Vector3(worldPoint.x, destY, worldPoint.z);

  if (targetMarker) {
    targetMarker.position.set(worldPoint.x, destY + 0.03, worldPoint.z);
    targetMarker.visible = true;
  }
}

// 每幀更新玩家角色移動、關節擺動與跟隨寵物
function updatePlayer(time) {
  if (!playerState) return;

  const pos = playerState.group.position;
  let isMoving = false;

  if (playerState.targetPos) {
    const dx = playerState.targetPos.x - pos.x;
    const dz = playerState.targetPos.z - pos.z;
    const distXZ = Math.hypot(dx, dz);

    if (distXZ > 0.12) {
      isMoving = true;
      const step = Math.min(playerState.speed, distXZ);
      pos.x += (dx / distXZ) * step;
      pos.z += (dz / distXZ) * step;
      // 平滑高度過渡（例如從平台走到水面或反之）
      pos.y += (playerState.targetPos.y - pos.y) * 0.25;
      // 讓玩家面向移動方向（+Z 為正面）
      playerState.yaw = Math.atan2(dx, dz);
      playerState.group.rotation.y = playerState.yaw;
    } else {
      // 抵達目標地點，停止移動並隱藏落點標記
      pos.y = playerState.targetPos.y;
      playerState.targetPos = null;
      if (targetMarker) {
        targetMarker.visible = false;
      }
    }
  }

  // 移動時前後擺動雙手與雙腳關節，靜止時回到自然站姿
  if (isMoving) {
    const swing = Math.sin(time * 11) * 0.6;
    playerState.leftLeg.rotation.x = swing;
    playerState.rightLeg.rotation.x = -swing;
    playerState.leftArm.rotation.x = -swing * 0.85;
    playerState.rightArm.rotation.x = swing * 0.85;
  } else {
    playerState.leftLeg.rotation.x *= 0.8;
    playerState.rightLeg.rotation.x *= 0.8;
    playerState.leftArm.rotation.x *= 0.8;
    playerState.rightArm.rotation.x *= 0.8;
  }

  // 更新玩家跟隨寵物的位置與小腳擺動
  if (playerState.pet) {
    const followOffset = new THREE.Vector3(0.75, 0, -0.55).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      playerState.yaw
    );
    playerState.pet.group.position.copy(pos).add(followOffset);
    playerState.pet.group.rotation.y = playerState.yaw - Math.PI / 2;

    const petAmp = isMoving ? 0.55 : 0.12;
    const petSwing = Math.sin(time * (isMoving ? 15 : 4)) * petAmp;
    playerState.pet.legs.forEach((leg, lIdx) => {
      leg.rotation.z = lIdx % 2 === 0 ? petSwing : -petSwing;
    });
  }
}

// 建立來回散步的 NPC 行人（使用 1:1.5 膠囊角色與關節擺動）
function createPedestrian(scene, startPos, endPos, speed, options = {}) {
  // 建構角色骨架與外觀
  const rig = buildCharacterRig(options);
  // 設定初始位置並加入場景
  rig.group.position.copy(startPos);
  scene.add(rig.group);

  // 若有寵物，將寵物加入場景
  if (rig.pet) {
    rig.pet.group.position.copy(startPos);
    scene.add(rig.pet.group);
  }

  // 將行人資料推入 movers 陣列
  movers.push({
    mesh: rig.group,
    leftArm: rig.leftArm,
    rightArm: rig.rightArm,
    leftLeg: rig.leftLeg,
    rightLeg: rig.rightLeg,
    pet: rig.pet,
    start: startPos.clone(),
    end: endPos.clone(),
    speed: speed,
    progress: Math.random(), // 隨機初始進度讓動作錯開
    direction: 1,             // 1 代表從起點往終點，-1 代表折返
    type: 'pedestrian'
  });
}

// 建立騎腳踏車的 NPC 路人（圓柱車輪 ＋ 方塊車架 ＋ 1:1.5 膠囊騎士與關節擺動）
function createCyclist(scene, startPos, endPos, speed, options = {}) {
  // 建立腳踏車整組容器（車頭朝向 +Z 軸，與騎士模型朝向一致）
  const bikeRoot = new THREE.Group();
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });

  // 前後圓柱車輪（沿 Z 軸排列，輪軸朝 X 軸）
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12);
  wheelGeo.rotateZ(Math.PI / 2);

  const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
  frontWheel.position.set(0, 0.32, 0.55);
  frontWheel.castShadow = true;
  bikeRoot.add(frontWheel);

  const backWheel = new THREE.Mesh(wheelGeo, wheelMat);
  backWheel.position.set(0, 0.32, -0.55);
  backWheel.castShadow = true;
  bikeRoot.add(backWheel);

  // 車架方塊
  const mainFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.05), frameMat);
  mainFrame.position.set(0, 0.52, 0);
  mainFrame.castShadow = true;
  bikeRoot.add(mainFrame);

  // 前叉與車手把方塊
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.1), frameMat);
  fork.position.set(0, 0.65, 0.45);
  fork.rotation.x = -0.25;
  fork.castShadow = true;
  bikeRoot.add(fork);

  const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.08), frameMat);
  handlebar.position.set(0, 0.88, 0.4);
  handlebar.castShadow = true;
  bikeRoot.add(handlebar);

  // 建立 1:1.5 膠囊騎士並放在座墊上方
  const riderRig = buildCharacterRig(options);
  riderRig.group.position.set(0, 0.46, -0.12);
  // 騎車時身體微微向前傾
  riderRig.group.rotation.x = 0.25;
  bikeRoot.add(riderRig.group);

  // 設定初始位置並加入場景
  bikeRoot.position.copy(startPos);
  scene.add(bikeRoot);

  // 若有寵物，將寵物加入場景
  if (riderRig.pet) {
    riderRig.pet.group.position.copy(startPos);
    scene.add(riderRig.pet.group);
  }

  // 將腳踏車騎士推入 movers 陣列
  movers.push({
    mesh: bikeRoot,
    frontWheel: frontWheel,
    backWheel: backWheel,
    leftArm: riderRig.leftArm,
    rightArm: riderRig.rightArm,
    leftLeg: riderRig.leftLeg,
    rightLeg: riderRig.rightLeg,
    pet: riderRig.pet,
    start: startPos.clone(),
    end: endPos.clone(),
    speed: speed,
    progress: Math.random(),
    direction: 1,
    type: 'cyclist'
  });
}

// 每幀更新所有 NPC 行人與腳踏車位置的函式
function updateMovers(time) {
  movers.forEach((m, idx) => {
    // 計算起點到終點的總距離
    const dist = m.start.distanceTo(m.end);
    // 根據速度與總距離推進進度比例（0 到 1 之間）
    m.progress += (m.speed / dist) * m.direction;

    // 若到達終點或起點，反轉移動方向實現來回移動
    if (m.progress >= 1) {
      m.progress = 1;
      m.direction = -1;
    } else if (m.progress <= 0) {
      m.progress = 0;
      m.direction = 1;
    }

    // 使用線性插值計算當前座標
    const currentPos = new THREE.Vector3().lerpVectors(m.start, m.end, m.progress);
    m.mesh.position.copy(currentPos);

    // 計算行進方向向量並讓角色面向前進方向（模型正面為 +Z）
    const targetPoint = m.direction === 1 ? m.end : m.start;
    const dx = targetPoint.x - currentPos.x;
    const dz = targetPoint.z - currentPos.z;
    const yaw = Math.atan2(dx, dz);
    m.mesh.rotation.y = yaw;

    // 根據角色類型更新手腳關節前後擺動動畫
    if (m.type === 'cyclist') {
      // 車輪沿 X 軸滾動
      m.frontWheel.rotation.x += 0.25;
      m.backWheel.rotation.x += 0.25;
      // 騎士雙腿踩踏板前後擺動，雙手扶把微幅擺動
      const pedalAngle = Math.sin(time * 12 + idx) * 0.45;
      m.leftLeg.rotation.x = pedalAngle;
      m.rightLeg.rotation.x = -pedalAngle;
      m.leftArm.rotation.x = -0.55 + Math.sin(time * 6 + idx) * 0.08;
      m.rightArm.rotation.x = -0.55 - Math.sin(time * 6 + idx) * 0.08;
    } else {
      // 行人雙腳與雙手呈對稱前後擺動（左腳前擺時右手前擺）
      const swing = Math.sin(time * 9 + idx) * 0.55;
      m.leftLeg.rotation.x = swing;
      m.rightLeg.rotation.x = -swing;
      m.leftArm.rotation.x = -swing * 0.85;
      m.rightArm.rotation.x = swing * 0.85;
    }

    // 若角色有帶寵物，讓寵物跟隨在角色側後方並擺動四隻小腳
    if (m.pet) {
      const followOffset = new THREE.Vector3(0.75, 0, -0.55).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        yaw
      );
      m.pet.group.position.copy(currentPos).add(followOffset);
      m.pet.group.rotation.y = yaw - Math.PI / 2;

      const petSwing = Math.sin(time * 14 + idx) * 0.5;
      m.pet.legs.forEach((leg, lIdx) => {
        leg.rotation.z = lIdx % 2 === 0 ? petSwing : -petSwing;
      });
    }
  });
}