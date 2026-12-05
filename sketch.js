// 宣告 Three.js 的核心全域變數：場景、透視攝影機、渲染器
let scene, camera, renderer;
// 定義視角縮放參數 viewSize（數值越小畫面放得越大，數值越大視野越廣）
let viewSize = 35;
// 宣告射線偵測器與滑鼠標準化座標，用於滑鼠點擊移動玩家角色
let raycaster, mouseNDC;
// 玩家自訂控制面板 DOM 參照
let playerPanelEl = null;

// p5.js 的初始化函式，程式啟動時執行一次
function setup() {
  // 建立一個全視窗大小的 p5 畫布（作為事件接收或疊加層基礎）
  let cnv = createCanvas(windowWidth, windowHeight);
  // 隱藏 p5 預設的 2D 畫布，避免遮擋 Three.js 的 WebGL 畫布
  cnv.style('display', 'none');

  // 1. 初始化 Three.js 場景
  scene = new THREE.Scene();
  // 設定場景背景顏色為柔和的天空淡藍色
  scene.background = new THREE.Color(0xdbeafe);
  // 加入淡藍色距離霧氣，讓遠處水面自然融入背景
  scene.fog = new THREE.Fog(0xdbeafe, 45, 110);

  // 2. 初始化透視攝影機（PerspectiveCamera）
  // 參數依序為：垂直視角(FOV)、畫面長寬比、近裁切面、遠裁切面
  camera = new THREE.PerspectiveCamera(40, windowWidth / windowHeight, 0.1, 1000);
  // 更新攝影機右上方斜俯視位置與縮放距離
  updateCameraPosition();

  // 3. 初始化 WebGL 渲染器並開啟抗鋸齒
  renderer = new THREE.WebGLRenderer({ antialias: true });
  // 設定渲染器輸出尺寸為整個視窗大小
  renderer.setSize(windowWidth, windowHeight);
  // 設定裝置像素比以保持高解析度螢幕銳利
  renderer.setPixelRatio(window.devicePixelRatio);
  // 啟用陰影貼圖渲染功能
  renderer.shadowMap.enabled = true;
  // 設定柔和陰影類型（PCFSoftShadowMap 可產生平滑邊緣的陰影）
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 將 Three.js 的畫布加入網頁 body 中
  document.body.appendChild(renderer.domElement);

  // 4. 初始化射線偵測器與滑鼠點擊監聽
  raycaster = new THREE.Raycaster();
  mouseNDC = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown);

  // 5. 設定場景燈光與柔和陰影
  // 加入半球光（天空淡藍光 ＋ 水面微弱反光），提供均勻基礎照明
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x88d4f2, 0.65);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  // 加入模擬陽光的平行光（DirectionalLight）以產生清晰且柔和的投影
  const dirLight = new THREE.DirectionalLight(0xfffbeb, 0.9);
  // 設定光源從右上方斜射而下
  dirLight.position.set(25, 40, 20);
  // 允許此平行光投射陰影
  dirLight.castShadow = true;
  // 設定陰影貼圖解析度（2048x2048 讓柔和陰影邊緣細膩不鋸齒）
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  // 設定平行光產生陰影的涵蓋範圍（確保三塊平台都在陰影計算區內）
  const d = 32;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 100;
  // 微調陰影偏移量避免表面產生條紋瑕疵（Shadow Acne）
  dirLight.shadow.bias = -0.0005;
  // 將平行光加入場景
  scene.add(dirLight);

  // 6. 呼叫 scene.js 中的函式建構所有 3D 物件
  buildScene(scene);

  // 7. 建立玩家角色自訂設定與暱稱輸入面板
  createPlayerCustomizerUI();
}

// 建立右上角玩家角色自訂面板的函式
function createPlayerCustomizerUI() {
  // 建立面板外框容器
  const panel = document.createElement('div');
  panel.id = 'player-customizer-panel';
  panel.style.cssText = [
    'position: fixed',
    'top: 16px',
    'right: 16px',
    'z-index: 20',
    'width: 240px',
    'padding: 14px',
    'border-radius: 12px',
    'background: rgba(15, 23, 42, 0.85)',
    'color: #f8fafc',
    'font-family: sans-serif',
    'font-size: 13px',
    'box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25)',
    'backdrop-filter: blur(6px)'
  ].join(';');

  // 面板標題與提示文字
  panel.innerHTML = `
    <div style="font-weight:700;font-size:15px;margin-bottom:8px;">玩家角色設定</div>
    <div style="font-size:11px;color:#cbd5e1;margin-bottom:10px;">點擊平台或水面讓角色移動</div>
    <label style="display:block;margin-bottom:8px;">
      玩家暱稱：
      <input id="inp-nickname" type="text" value="玩家" maxlength="12"
        style="width:100%;box-sizing:border-box;margin-top:4px;padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;" />
    </label>
    <div style="display:flex;gap:10px;margin-bottom:8px;">
      <label style="flex:1;">
        上衣顏色：
        <input id="inp-shirt" type="color" value="#2563eb"
          style="width:100%;height:28px;margin-top:4px;border:none;border-radius:4px;cursor:pointer;background:none;" />
      </label>
      <label style="flex:1;">
        頭髮顏色：
        <input id="inp-hair" type="color" value="#1e293b"
          style="width:100%;height:28px;margin-top:4px;border:none;border-radius:4px;cursor:pointer;background:none;" />
      </label>
    </div>
    <label style="display:flex;align-items:center;gap:6px;margin-bottom:6px;cursor:pointer;">
      <input id="inp-hat" type="checkbox" checked /> 是否戴帽子
    </label>
    <label style="display:flex;align-items:center;gap:6px;margin-bottom:6px;cursor:pointer;">
      <input id="inp-backpack" type="checkbox" checked /> 是否背背包
    </label>
    <label style="display:flex;align-items:center;gap:6px;margin-bottom:12px;cursor:pointer;">
      <input id="inp-pet" type="checkbox" checked /> 是否帶著寵物
    </label>
    <button id="btn-apply-player" type="button"
      style="width:100%;padding:8px;border:none;border-radius:8px;background:#3b82f6;color:#fff;font-weight:700;cursor:pointer;">
      套用角色設定
    </button>
  `;

  // 阻止面板內部的滑鼠事件冒泡至畫布
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(panel);
  playerPanelEl = panel;

  // 綁定「套用角色設定」按鈕點擊事件
  document.getElementById('btn-apply-player').addEventListener('click', () => {
    const nickname = document.getElementById('inp-nickname').value;
    const shirtHex = document.getElementById('inp-shirt').value;
    const hairHex = document.getElementById('inp-hair').value;
    const hasHat = document.getElementById('inp-hat').checked;
    const hasBackpack = document.getElementById('inp-backpack').checked;
    const hasPet = document.getElementById('inp-pet').checked;

    initPlayerCharacter(scene, new THREE.Vector3(0, 0.6, 1.5), {
      nickname: nickname,
      shirtColor: parseInt(shirtHex.replace('#', '0x'), 16),
      hairColor: parseInt(hairHex.replace('#', '0x'), 16),
      hasHat: hasHat,
      hasBackpack: hasBackpack,
      hasPet: hasPet
    });
  });
}

// 處理畫布滑鼠按下事件：將滑鼠點擊位置轉為 3D 座標並命令玩家移動
function handleCanvasPointerDown(event) {
  // 只處理滑鼠左鍵點擊
  if (event.button !== 0) return;
  // 若點擊在控制面板內則不觸發移動
  if (playerPanelEl && playerPanelEl.contains(event.target)) return;

  const rect = renderer.domElement.getBoundingClientRect();
  // 將螢幕座標轉換為 Three.js 標準化裝置座標（NDC: -1 到 +1）
  mouseNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouseNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  // 以透視攝影機發射射線並偵測與可走動平台／橋面／水面的交點
  raycaster.setFromCamera(mouseNDC, camera);
  const hits = raycaster.intersectObjects(walkableMeshes, false);

  if (hits.length > 0) {
    // 優先選取最高（Y 值最大）的交點，避免誤判平台下方的水面
    let bestHit = hits[0];
    for (let i = 1; i < hits.length; i++) {
      if (hits[i].point.y > bestHit.point.y) {
        bestHit = hits[i];
      }
    }
    setPlayerMoveTarget(bestHit.point);
  }
}

// 根據 viewSize 更新透視攝影機位置的函式
function updateCameraPosition() {
  // 保持固定的右上方斜俯視方向比例向量（X: 0.75, Y: 0.85, Z: 0.85）
  // 將 viewSize 乘上方向比例，改變 viewSize 即可沿著視線軸線推近或拉遠縮放
  camera.position.set(viewSize * 0.75, viewSize * 0.85, viewSize * 0.85);
  // 讓攝影機始終對準場景正中央 (0, 0, 0)
  camera.lookAt(0, 0, 0);
}

// p5.js 的主繪圖迴圈，每秒執行約 60 次
function draw() {
  // 取得目前經過的秒數（p5 的 millis() 除以 1000）
  const currentTime = millis() / 1000;
  // 更新 scene.js 中所有 NPC 行人與腳踏車騎士的移動與動畫
  updateMovers(currentTime);
  // 更新玩家角色移動、手腳關節擺動與跟隨寵物
  updatePlayer(currentTime);
  // 使用 Three.js 渲染器繪製當前畫面
  renderer.render(scene, camera);
}

// p5.js 的滑鼠滾輪事件監聽函式
function mouseWheel(event) {
  // 根據滾輪滾動量（event.delta）調整 viewSize 數值
  viewSize += event.delta * 0.03;
  // 限制 viewSize 的最小與最大值，避免縮放過近穿模或過遠看不見
  viewSize = constrain(viewSize, 12, 75);
  // 立即更新透視攝影機的位置以反映新的縮放比例
  updateCameraPosition();
  // 回傳 false 防止網頁出現預設的捲動行為
  return false;
}

// p5.js 的視窗大小改變事件監聽函式
function windowResized() {
  // 同步調整 p5 畫布尺寸
  resizeCanvas(windowWidth, windowHeight);
  // 更新透視攝影機的長寬比
  camera.aspect = windowWidth / windowHeight;
  // 重新計算攝影機投影矩陣
  camera.updateProjectionMatrix();
  // 更新 Three.js 渲染器的輸出尺寸
  renderer.setSize(windowWidth, windowHeight);
}