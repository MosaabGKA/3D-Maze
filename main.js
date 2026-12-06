/**
 * 3D Maze Adventure - CSCI452 Computer Graphics Project
 * 
 * An interactive 3D maze game built with Three.js featuring:
 * - Procedural maze generation using DFS algorithm
 * - Keyboard-controlled character navigation (WASD/Arrow keys)
 * - Collision detection with axis-aligned bounding boxes
 * - Automatic coin collection by proximity, with raycast hover feedback
 * - Timer and score tracking
 * - Dynamic lighting with shadows
 * - Continuous animations (rotating goal, floating coins)
 * 
 * Requirements met:
 * - 4 geometries: BoxGeometry, TorusGeometry, PlaneGeometry, CylinderGeometry
 * - 3 light types: AmbientLight, HemisphereLight, DirectionalLight
 * - 3 material types: MeshBasicMaterial, MeshPhongMaterial, MeshStandardMaterial
 * - External texture: Procedural ground and masonry textures (canvas-based)
 * - Shadows enabled on renderer, lights, and objects
 * - Smooth third-person camera that follows the character's heading
 * - Raycasting for coin hover feedback and AABB collision detection
 * - Continuous animations
 * - Organized, commented code structure
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.117.1/build/three.module.js";
// ============================================================================
// CONFIGURATION
// ============================================================================
const CONFIG = {
    MAZE_SIZE: 11,           // Must be odd for perfect maze generation
    CELL_SIZE: 4,            // Size of each maze cell
    WALL_HEIGHT: 3.2,        // Height of maze walls
    WALL_THICKNESS: 0.35,    // Thickness of walls
    MOVE_SPEED: 0.21,        // Character movement speed
    TURN_SPEED: 0.045,
    CAMERA_OFFSET: new THREE.Vector3(0, 4.5, 8.5),
    CAMERA_SMOOTHNESS: 0.1,
    CAMERA_ZOOM_MIN: 0.65,
    CAMERA_ZOOM_MAX: 1.7,
    COIN_COUNT: 0,           // Will be calculated based on maze size
    COIN_RADIUS: 0.4,        // Coin size
    COIN_HEIGHT: 0.12,       // Coin thickness
    COIN_PICKUP_RADIUS: 1.1,
    GOAL_RADIUS: 1.0,        // Goal ring size
    COLLISION_MARGIN: 0.3,   // Extra margin for collision detection
};

const DIFFICULTIES = {
    easy: { mazeSize: 7, moveSpeed: 0.16 },
    normal: { mazeSize: 11, moveSpeed: 0.21 },
    hard: { mazeSize: 15, moveSpeed: 0.25 },
};

// Color palette (hex codes for cohesive theme)
const COLORS = {
    BACKGROUND: 0x0f172a,    // Dark slate
    GROUND: 0xffffff,        // Let the stone texture define the ground color
    WALL: 0xffffff,          // Untinted masonry texture
    WALL_HIGHLIGHT: 0xfacc15, // Yellow 400 (collision warning)
    CHARACTER_BODY: 0x3b82f6, // Blue 500
    CHARACTER_HEAD: 0xf8fafc, // Slate 50
    CHARACTER_LEG: 0x2563eb,  // Blue 600
    CHARACTER_VISOR: 0x0f172a, // Slate 900
    COIN: 0xfbbf24,           // Amber 400
    COIN_EMISSIVE: 0x92400e,  // Amber 800
    GOAL_RING: 0x22c55e,      // Green 500
    GOAL_COLUMN: 0x86efac,    // Green 300
    AMBIENT: 0xffffff,        // White
};

// ============================================================================
// GLOBAL STATE
// ============================================================================
let scene, camera, renderer;
let character, characterParts = {};
let mazeData = { obstacles: [], coins: [], start: null, goal: null, goalRing: null, startRotation: 0 };
let keys = {};
let collectedCoins = 0;
let totalCoins = 0;
let mazeCompleted = false;
let gameStarted = false;
let selectedDifficulty = 'normal';
let gameStartTime = Date.now();
let animationTime = 0;
let walkCycle = 0;
let cameraZoom = 1;
const highlightedObstacles = new Set();
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let intersectedCoin = null;

// DOM Elements
const loadingEl = document.getElementById('loading');
const coinCountEl = document.getElementById('coin-count');
const timerEl = document.getElementById('timer');
const statusEl = document.getElementById('status-message');
const winScreen = document.getElementById('win-screen');
const finalCoinsEl = document.getElementById('final-coins');
const finalTimeEl = document.getElementById('final-time');
const startMenu = document.getElementById('start-menu');
const startGameButton = document.getElementById('start-game');
const speedRegulator = document.getElementById('speed-regulator');
const speedValue = document.getElementById('speed-value');

// ============================================================================
// 1. SCENE INITIALIZATION
// ============================================================================
function initScene() {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(COLORS.BACKGROUND);
    scene.fog = new THREE.Fog(COLORS.BACKGROUND, 30, 80);

    // Camera
    camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.1,
        200
    );

    // Renderer with shadows
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Append to #canvas-container instead of document.body to keep it within the viewport
    const canvasContainer = document.getElementById('canvas-container');
    canvasContainer.appendChild(renderer.domElement);
    renderer.domElement.addEventListener('wheel', onCameraZoom, { passive: false });

    // Lighting - Ambient Light (first light type)
    const ambientLight = new THREE.AmbientLight(COLORS.AMBIENT, 0.2);
    scene.add(ambientLight);

    const hemisphereLight = new THREE.HemisphereLight(0xdbeafe, 0x40352b, 0.6);
    scene.add(hemisphereLight);

    // Lighting - Directional Light (second light type) with shadows
    const sunLight = new THREE.DirectionalLight(0xffedcc, 1.0);
    sunLight.position.set(20, 40, 20);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.left = -40;
    sunLight.shadow.camera.right = 40;
    sunLight.shadow.camera.top = 40;
    sunLight.shadow.camera.bottom = -40;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 100;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Ground Plane (PlaneGeometry - one of 4+ geometries)
    const groundSize = 15 * CONFIG.CELL_SIZE + 10;
    const groundGeometry = new THREE.PlaneGeometry(groundSize, groundSize);
    const groundMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.GROUND,
        roughness: 1,
        metalness: 0
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Procedural Texture for Ground (external texture requirement - canvas-based)
    createProceduralGroundTexture(ground);

    // Window Resize Handler
    window.addEventListener('resize', onWindowResize);

    // Hide loading screen
    loadingEl.style.display = 'none';

    return { scene, camera, renderer };
}

/**
 * Creates a procedural stone texture for the ground.
 */
function createProceduralGroundTexture(groundMesh) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Base color
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 512);

    // Staggered flagstones with low-contrast mortar lines
    const tileWidth = 64;
    const tileHeight = 32;
    for (let y = 0; y < 512; y += tileHeight) {
        const rowOffset = (y / tileHeight) % 2 === 0 ? 0 : tileWidth / 2;
        for (let x = -tileWidth; x < 512; x += tileWidth) {
            const shade = 45 + Math.floor(Math.random() * 16);
            ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 7})`;
            ctx.fillRect(x + rowOffset + 2, y + 2, tileWidth - 4, tileHeight - 4);
        }
    }

    // Add some noise for texture variation
    const imageData = ctx.getImageData(0, 0, 512, 512);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * 10;
        data[i] = Math.max(0, Math.min(255, data[i] + noise));     // R
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise)); // G
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise)); // B
    }
    ctx.putImageData(imageData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(8, 8);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.encoding = THREE.sRGBEncoding;

    groundMesh.material.map = texture;
    groundMesh.material.needsUpdate = true;
}

function createMasonryTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#34393e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const brickWidth = 128;
    const brickHeight = 64;
    for (let y = 0; y < canvas.height; y += brickHeight) {
        const rowOffset = (y / brickHeight) % 2 === 0 ? 0 : brickWidth / 2;
        for (let x = -brickWidth; x < canvas.width; x += brickWidth) {
            const shade = 105 + Math.floor(Math.random() * 22);
            ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 5})`;
            ctx.fillRect(x + rowOffset + 3, y + 3, brickWidth - 6, brickHeight - 6);
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.encoding = THREE.sRGBEncoding;
    return texture;
}

// ============================================================================
// 2. CHARACTER CREATION (Hierarchical Model using THREE.Group)
// ============================================================================
function createCharacter() {
    const character = new THREE.Group();

    // Torso (BoxGeometry)
    const torsoGeometry = new THREE.BoxGeometry(1.0, 1.4, 0.6);
    const torsoMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.CHARACTER_BODY,
        roughness: 0.55,
        metalness: 0.05
    });
    const torso = new THREE.Mesh(torsoGeometry, torsoMaterial);
    torso.position.y = 1.3;
    torso.castShadow = true;
    torso.receiveShadow = true;
    character.add(torso);
    characterParts.torso = torso;

    // Head (BoxGeometry)
    const headGeometry = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    const headMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.CHARACTER_HEAD,
        roughness: 0.72
    });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.y = 2.5;
    head.castShadow = true;
    character.add(head);
    characterParts.head = head;

    // Visor (BoxGeometry) - shows forward direction (-Z)
    const visorGeometry = new THREE.BoxGeometry(0.55, 0.25, 0.1);
    const visorMaterial = new THREE.MeshBasicMaterial({ color: COLORS.CHARACTER_VISOR });
    const visor = new THREE.Mesh(visorGeometry, visorMaterial);
    visor.position.set(0, 2.55, -0.42);
    character.add(visor);
    characterParts.visor = visor;

    // Legs (BoxGeometry) - for walking animation
    const legGeometry = new THREE.BoxGeometry(0.4, 0.7, 0.45);
    const legMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.CHARACTER_LEG,
        roughness: 0.62,
        metalness: 0.04
    });

    const leftLeg = new THREE.Mesh(legGeometry, legMaterial);
    leftLeg.position.set(-0.3, 0.35, 0);
    leftLeg.castShadow = true;
    character.add(leftLeg);
    characterParts.leftLeg = leftLeg;

    const rightLeg = new THREE.Mesh(legGeometry, legMaterial);
    rightLeg.position.set(0.3, 0.35, 0);
    rightLeg.castShadow = true;
    character.add(rightLeg);
    characterParts.rightLeg = rightLeg;

    // Add character to scene
    scene.add(character);
    return character;
}

// ============================================================================
// 3. MAZE GENERATION & OBSTACLES
// ============================================================================
function createMaze() {
    const size = CONFIG.MAZE_SIZE;
    const cell = CONFIG.CELL_SIZE;
    const origin = -(size * cell) / 2;
    const wallHeight = CONFIG.WALL_HEIGHT;
    const wallThickness = CONFIG.WALL_THICKNESS;
    const wallTexture = createMasonryTexture();

    // Textured, rough stone material
    const wallMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: wallTexture,
        roughness: 0.88,
        metalness: 0
    });

    const obstacles = [];
    const coins = [];

    // Helper to add wall with bounding box
    function addWall(x, z, w, d) {
        const geometry = new THREE.BoxBufferGeometry(w, wallHeight, d);
        const uvs = geometry.attributes.uv;
        const normals = geometry.attributes.normal;
        for (let i = 0; i < uvs.count; i++) {
            const horizontalLength = Math.abs(normals.getX(i)) > 0.5 ? d : w;
            uvs.setXY(
                i,
                uvs.getX(i) * horizontalLength / 4,
                uvs.getY(i) * wallHeight / 3.2
            );
        }
        uvs.needsUpdate = true;
        const mesh = new THREE.Mesh(geometry, wallMaterial.clone());
        mesh.position.set(x, wallHeight / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);

        // Create bounding box for collision detection
        const box = new THREE.Box3().setFromObject(mesh);
        // Expand slightly for better collision feel
        box.expandByScalar(CONFIG.COLLISION_MARGIN);
        obstacles.push({ mesh, box });
    }

    // --- Perfect Maze Generation using DFS (Recursive Backtracking) ---
    // Each cell has 4 walls: N, E, S, W. open[r][c][dir] = true means passage exists.
    const open = Array.from({ length: size }, () => 
        Array.from({ length: size }, () => ({ N: false, E: false, S: false, W: false }))
    );
    const visited = Array.from({ length: size }, () => Array(size).fill(false));
    const stack = [{ r: 0, c: 0 }];
    visited[0][0] = true;

    while (stack.length > 0) {
        const current = stack[stack.length - 1];
        const choices = [];

        // Check unvisited neighbors
        if (current.r > 0 && !visited[current.r - 1][current.c]) choices.push('N');
        if (current.c < size - 1 && !visited[current.r][current.c + 1]) choices.push('E');
        if (current.r < size - 1 && !visited[current.r + 1][current.c]) choices.push('S');
        if (current.c > 0 && !visited[current.r][current.c - 1]) choices.push('W');

        if (choices.length === 0) {
            stack.pop(); // Backtrack
            continue;
        }

        // Randomly choose a direction
        const direction = choices[Math.floor(Math.random() * choices.length)];
        let next;
        switch (direction) {
            case 'N': next = { r: current.r - 1, c: current.c }; break;
            case 'E': next = { r: current.r, c: current.c + 1 }; break;
            case 'S': next = { r: current.r + 1, c: current.c }; break;
            case 'W': next = { r: current.r, c: current.c - 1 }; break;
        }

        // Carve passage between current and next
        open[current.r][current.c][direction] = true;
        const opposite = { N: 'S', E: 'W', S: 'N', W: 'E' }[direction];
        open[next.r][next.c][opposite] = true;
        visited[next.r][next.c] = true;
        stack.push(next);
    }

    // --- Build Walls from Maze Data ---
    // Close all four boundaries; the player starts inside the maze.
    const boundaryLength = size * cell + wallThickness;
    addWall(0, origin, boundaryLength, wallThickness);
    addWall(0, origin + size * cell, boundaryLength, wallThickness);
    addWall(origin, 0, wallThickness, boundaryLength);
    addWall(origin + size * cell, 0, wallThickness, boundaryLength);

    // Internal walls: add wall where cells are NOT connected
    // Horizontal walls (between rows) - check N connection
    for (let r = 1; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (!open[r][c].N) {
                const x = origin + (c + 0.5) * cell;
                const z = origin + r * cell;
                addWall(x, z, cell + 0.05, wallThickness);
            }
        }
    }
    // Vertical walls (between columns) - check W connection
    for (let c = 1; c < size; c++) {
        for (let r = 0; r < size; r++) {
            if (!open[r][c].W) {
                const x = origin + c * cell;
                const z = origin + (r + 0.5) * cell;
                addWall(x, z, wallThickness, cell + 0.05);
            }
        }
    }

    // --- Start and Goal Positions ---
    const start = new THREE.Vector3(origin + cell / 2, 0, origin + cell / 2);
    const goal = new THREE.Vector3(
        origin + (size - 0.5) * cell,
        0,
        origin + (size - 0.5) * cell
    );

    const startRotation = open[0][0].E ? -Math.PI / 2 : Math.PI;

    // --- Goal Ring (TorusGeometry - one of 4 geometries) ---
    const goalRingGeometry = new THREE.TorusGeometry(CONFIG.GOAL_RADIUS, 0.2, 16, 32);
    const goalRingMaterial = new THREE.MeshBasicMaterial({ 
        color: COLORS.GOAL_RING,
        side: THREE.DoubleSide
    });
    const goalRing = new THREE.Mesh(goalRingGeometry, goalRingMaterial);
    goalRing.rotation.x = Math.PI / 2;
    goalRing.position.set(goal.x, 1.2, goal.z);
    scene.add(goalRing);

    // Goal Column (CylinderGeometry - one of 4 geometries)
    const goalColumnGeometry = new THREE.CylinderGeometry(0.6, 0.6, 2.2, 24);
    const goalColumnMaterial = new THREE.MeshPhongMaterial({
        color: COLORS.GOAL_COLUMN,
        transparent: true,
        opacity: 0.4,
        shininess: 90,
        specular: 0xffffff
    });
    const goalColumn = new THREE.Mesh(goalColumnGeometry, goalColumnMaterial);
    goalColumn.position.set(goal.x, 1.1, goal.z);
    scene.add(goalColumn);

    // --- Coins (CylinderGeometry) ---
    const coinGeometry = new THREE.CylinderGeometry(CONFIG.COIN_RADIUS, CONFIG.COIN_RADIUS, CONFIG.COIN_HEIGHT, 24);
    const coinMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.COIN,
        emissive: COLORS.COIN_EMISSIVE,
        roughness: 0.28,
        metalness: 0.78
    });

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            // Skip start and goal cells
            if ((r === 0 && c === 0) || (r === size - 1 && c === size - 1)) continue;

            const coin = new THREE.Group();
            coin.position.set(
                origin + (c + 0.5) * cell,
                0.8,
                origin + (r + 0.5) * cell
            );

            const coinMesh = new THREE.Mesh(coinGeometry, coinMaterial);
            coinMesh.rotation.x = Math.PI / 2;
            coinMesh.castShadow = true;
            coinMesh.receiveShadow = true;
            coin.add(coinMesh);

            // Store base Y for floating animation
            coin.userData.baseY = coin.position.y;
            coin.userData.phase = Math.random() * Math.PI * 2;
            coin.userData.collected = false;

            scene.add(coin);
            coins.push(coin);
        }
    }

    CONFIG.COIN_COUNT = coins.length;
    totalCoins = coins.length;
    coinCountEl.textContent = `0 / ${totalCoins}`;

    return { obstacles, coins, start, goal, goalRing, startRotation };
}

// ============================================================================
// 4. INPUT HANDLING
// ============================================================================
function setupControls() {
    const keys = {
        w: false, a: false, s: false, d: false,
        ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false 
    };

    window.addEventListener('keydown', (e) => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (k === 'r' && !e.repeat && gameStarted) {
            restartGame();
            e.preventDefault();
            return;
        }
        if (k in keys) {
            keys[k] = true;
            e.preventDefault();
        }
    });

    window.addEventListener('keyup', (e) => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (k in keys) keys[k] = false;
    });

    // Mouse for coin hover highlighting
    window.addEventListener('mousemove', onMouseMove);
    return keys;
}

function setupStartMenu() {
    const difficultyButtons = document.querySelectorAll('[data-difficulty]');
    difficultyButtons.forEach(button => {
        button.addEventListener('click', () => {
            selectedDifficulty = button.dataset.difficulty;
            const difficulty = DIFFICULTIES[selectedDifficulty];
            speedRegulator.value = difficulty.moveSpeed;
            speedValue.value = difficulty.moveSpeed.toFixed(2);
            speedValue.textContent = difficulty.moveSpeed.toFixed(2);

            difficultyButtons.forEach(option => {
                option.setAttribute('aria-pressed', String(option === button));
            });
        });
    });

    speedRegulator.addEventListener('input', () => {
        speedValue.value = Number(speedRegulator.value).toFixed(2);
        speedValue.textContent = speedValue.value;
    });

    startGameButton.addEventListener('click', startGame);
}

function startGame() {
    const difficulty = DIFFICULTIES[selectedDifficulty];
    CONFIG.MAZE_SIZE = difficulty.mazeSize;
    CONFIG.MOVE_SPEED = Number(speedRegulator.value);
    mazeData = createMaze();

    character.position.copy(mazeData.start);
    character.rotation.y = mazeData.startRotation;
    character.updateMatrixWorld(true);
    camera.position.copy(CONFIG.CAMERA_OFFSET.clone().multiplyScalar(cameraZoom).applyMatrix4(character.matrixWorld));
    camera.lookAt(character.position.x, character.position.y + 1.5, character.position.z);

    gameStarted = true;
    mazeCompleted = false;
    gameStartTime = Date.now();
    startMenu.style.display = 'none';
    animate();
}

function onCameraZoom(event) {
    event.preventDefault();
    const zoomStep = event.deltaY > 0 ? 1.1 : 1 / 1.1;
    cameraZoom = THREE.MathUtils.clamp(
        cameraZoom * zoomStep,
        CONFIG.CAMERA_ZOOM_MIN,
        CONFIG.CAMERA_ZOOM_MAX
    );
}

function onMouseMove(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

// ============================================================================
// 5. COLLISION DETECTION & RAYCASTING
// ============================================================================

/**
 * Checks collision using bounding boxes (AABB)
 * Returns true if collision detected
 */
function checkCollision(newPosition) {
    // Create a temporary box at the new position
    const tempBox = new THREE.Box3();
    const characterBox = new THREE.Box3().setFromObject(character);
    const offset = new THREE.Vector3().subVectors(newPosition, character.position);
    tempBox.copy(characterBox).translate(offset);

    for (const obs of mazeData.obstacles) {
        if (tempBox.intersectsBox(obs.box)) {
            // Briefly highlight the wall; updateWallHighlights restores it afterward.
            obs.mesh.material.color.setHex(COLORS.WALL_HIGHLIGHT);
            obs.highlightUntil = Date.now() + 350;
            highlightedObstacles.add(obs);
            return true;
        }
    }
    return false;
}

/**
 * Raycasting provides visual hover feedback; coins are collected by proximity.
 */
function updateRaycasting() {
    raycaster.setFromCamera(mouse, camera);

    // Only check coins that haven't been collected
    const coinMeshes = mazeData.coins
        .filter(coin => !coin.userData.collected)
        .map(coin => coin.children[0]);

    const intersects = raycaster.intersectObjects(coinMeshes, false);

    // Reset previous intersection
    if (intersectedCoin && intersectedCoin !== intersects[0]?.object) {
        intersectedCoin.material.emissive.setHex(COLORS.COIN_EMISSIVE);
        intersectedCoin.material.needsUpdate = true;
        intersectedCoin = null;
    }

    // New intersection
    if (intersects.length > 0) {
        intersectedCoin = intersects[0].object;
        // Highlight on hover
        intersectedCoin.material.emissive.setHex(0xff8800);
        intersectedCoin.material.needsUpdate = true;
    }
}

function collectCoin(coinMesh) {
    const coinGroup = coinMesh.parent;
    if (coinGroup.userData.collected) return;

    coinGroup.userData.collected = true;
    coinGroup.visible = false;
    collectedCoins++;
    coinCountEl.textContent = `${collectedCoins} / ${totalCoins}`;

    // Visual feedback
    showStatus(`Coin collected! (${collectedCoins}/${totalCoins})`, 'success');
}

function collectNearbyCoins() {
    const pickupRadiusSquared = CONFIG.COIN_PICKUP_RADIUS ** 2;
    for (const coin of mazeData.coins) {
        if (coin.userData.collected) continue;

        const dx = character.position.x - coin.position.x;
        const dz = character.position.z - coin.position.z;
        if (dx * dx + dz * dz <= pickupRadiusSquared) {
            collectCoin(coin.children[0]);
        }
    }
}

/**
 * Shows a temporary status message
 */
function showStatus(message, type = 'info') {
    statusEl.textContent = message;
    statusEl.className = type;
    statusEl.style.display = 'block';
    
    clearTimeout(statusEl.hideTimeout);
    statusEl.hideTimeout = setTimeout(() => {
        statusEl.style.display = 'none';
    }, 2000);
}

// ============================================================================
// 6. CHARACTER MOVEMENT & ANIMATION
// ============================================================================
function updateCharacter() {
    if (!gameStarted || mazeCompleted) return;

    // Save current position for collision rollback
    const previousPosition = character.position.clone();
    const previousRotation = character.rotation.y;
    let isMoving = false;

    if (keys.w || keys.ArrowUp) {
        character.translateZ(-CONFIG.MOVE_SPEED);
        isMoving = true;
    }
    if (keys.s || keys.ArrowDown) {
        character.translateZ(CONFIG.MOVE_SPEED);
        isMoving = true;
    }
    if (keys.a || keys.ArrowLeft) {
        character.rotation.y += CONFIG.TURN_SPEED;
    }
    if (keys.d || keys.ArrowRight) {
        character.rotation.y -= CONFIG.TURN_SPEED;
    }

    // Test the complete new transform and roll it back if it hits a wall.
    character.updateMatrixWorld(true);
    if (checkCollision(character.position)) {
        character.position.copy(previousPosition);
        character.rotation.y = previousRotation;
        character.updateMatrixWorld(true);
    }

    // Walking animation
    if (isMoving && !checkCollision(character.position.clone().add(new THREE.Vector3(0.01, 0, 0)))) {
        walkCycle += 0.25;
        characterParts.leftLeg.rotation.x = Math.sin(walkCycle) * 0.6;
        characterParts.rightLeg.rotation.x = -Math.sin(walkCycle) * 0.6;
        characterParts.torso.rotation.x = Math.sin(walkCycle * 2) * 0.03;
    } else {
        // Reset to idle
        characterParts.leftLeg.rotation.x = 0;
        characterParts.rightLeg.rotation.x = 0;
        characterParts.torso.rotation.x = 0;
    }

    // Update hover highlighting and collect coins automatically on contact.
    updateRaycasting();
    collectNearbyCoins();

    // Check goal reached
    if (!mazeCompleted && character.position.distanceTo(mazeData.goal) < 1.8) {
        completeMaze();
    }
}

// ============================================================================
// 7. CAMERA FOLLOW SYSTEM
// ============================================================================
function updateFollowCamera() {
    character.updateMatrixWorld(true);
    const desiredPosition = CONFIG.CAMERA_OFFSET.clone()
        .multiplyScalar(cameraZoom)
        .applyMatrix4(character.matrixWorld);
    camera.position.lerp(desiredPosition, CONFIG.CAMERA_SMOOTHNESS);
    camera.lookAt(character.position.x, character.position.y + 1.5, character.position.z);
}

// ============================================================================
// 8. CONTINUOUS ANIMATIONS
// ============================================================================
function updateAnimations() {
    animationTime += 0.02;

    // Goal ring rotation (continuous animation)
    if (mazeData.goalRing) {
        mazeData.goalRing.rotation.z += 0.01;
        mazeData.goalRing.rotation.y += 0.005;
        // Pulse scale
        const pulse = 1 + Math.sin(animationTime * 2) * 0.05;
        mazeData.goalRing.scale.setScalar(pulse);
    }

    // Coin floating and rotation animation
    mazeData.coins.forEach((coin, index) => {
        if (coin.userData.collected) return;
        
        const coinMesh = coin.children[0];
        // Float up/down
        coin.position.y = coin.userData.baseY + Math.sin(animationTime * 1.5 + coin.userData.phase) * 0.25;
        // Rotate
        coinMesh.rotation.z += 0.02;
    });
}

// ============================================================================
// 9. TIMER & UI UPDATES
// ============================================================================
function updateTimer() {
    if (!gameStarted || mazeCompleted) return;
    
    const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
    const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const seconds = String(elapsed % 60).padStart(2, '0');
    timerEl.textContent = `${minutes}:${seconds}`;
}

function updateWallHighlights() {
    const now = Date.now();
    for (const obs of highlightedObstacles) {
        if (now >= obs.highlightUntil) {
            obs.mesh.material.color.setHex(COLORS.WALL);
            highlightedObstacles.delete(obs);
        }
    }
}

function completeMaze() {
    mazeCompleted = true;
    const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
    const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const seconds = String(elapsed % 60).padStart(2, '0');
    
    finalCoinsEl.textContent = `${collectedCoins} / ${totalCoins}`;
    finalTimeEl.textContent = `${minutes}:${seconds}`;
    
    winScreen.style.display = 'flex';
    showStatus('🎉 Maze Complete! Press R to play again', 'success');
}

function restartGame() {
    if (!gameStarted) return;
    
    // Remove old maze objects from scene
    mazeData.obstacles.forEach(obs => {
        scene.remove(obs.mesh);
    });
    mazeData.coins.forEach(coin => {
        scene.remove(coin);
    });
    if (mazeData.goalRing) scene.remove(mazeData.goalRing);
    // Goal column is not directly tracked, find and remove it
    const goalColumn = scene.getObjectByProperty('type', 'Mesh', (obj) => {
        return obj.geometry && obj.geometry.type === 'CylinderGeometry' && obj.material.color.equals(new THREE.Color(COLORS.GOAL_COLUMN));
    });
    if (goalColumn) scene.remove(goalColumn);

    // Generate fresh maze
    mazeData = createMaze();

    // Reset character
    character.position.copy(mazeData.start);
    character.rotation.y = mazeData.startRotation;
    character.updateMatrixWorld(true);
    
    // Reset camera
    camera.position.copy(CONFIG.CAMERA_OFFSET.clone().multiplyScalar(cameraZoom).applyMatrix4(character.matrixWorld));
    camera.lookAt(character.position.x, character.position.y + 1.5, character.position.z);
    // Reset coins
    collectedCoins = 0;
    coinCountEl.textContent = `0 / ${totalCoins}`;

    // Reset state
    mazeCompleted = false;
    gameStartTime = Date.now();
    walkCycle = 0;
    animationTime = 0;
    intersectedCoin = null;
    highlightedObstacles.clear();

    winScreen.style.display = 'none';
    statusEl.style.display = 'none';
}

// ============================================================================
// 10. WINDOW RESIZE HANDLER
// ============================================================================
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// ============================================================================
// 11. MAIN ANIMATION LOOP
// ============================================================================
function animate() {
    requestAnimationFrame(animate);

    if (!gameStarted) return;
    updateCharacter();
    updateFollowCamera();
    updateWallHighlights();
    updateAnimations();
    updateTimer();

    renderer.render(scene, camera);
}

// ============================================================================
// INITIALIZATION
// ============================================================================
function main() {
    initScene();
    character = createCharacter();
    keys = setupControls();
    setupStartMenu();

    // Wire up "Play Again" button (can't use inline onclick with ES modules)
    const playAgainBtn = document.getElementById('play-again-btn');
    if (playAgainBtn) {
        playAgainBtn.addEventListener('click', restartGame);
    }
}

// Start the game
main();