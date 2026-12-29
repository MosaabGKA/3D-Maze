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
 * - Local floor, wall, coin, sky, and SVG exit-ring textures loaded with fallbacks
 * - Shadows enabled on renderer, lights, and objects
 * - Follow camera plus OrbitControls mode for rotate, pan, and zoom
 * - Raycasting for coin hover and camera wall visibility; AABB wall collision detection
 * - Continuous animations
 * - Organized, commented code structure
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.117.1/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.117.1/examples/jsm/controls/OrbitControls.js";
// ============================================================================
// CONFIGURATION
// ============================================================================
const CONFIG = {
    MAZE_SIZE: 11,           // Must be odd for perfect maze generation
    CELL_SIZE: 4,            // Size of each maze cell
    WALL_HEIGHT: 3.2,        // Height of maze walls
    WALL_THICKNESS: 0.35,    // Thickness of walls
    MOVE_SPEED: 0.21,        // Distance per nominal 60 Hz frame; scaled by frame delta
    TURN_SPEED: 0.045,       // Radians per nominal 60 Hz frame; scaled by frame delta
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

// Ten campaign levels grow gradually from 7x7 to 15x15.
const CAMPAIGN_LEVEL_SIZES = [7, 7, 9, 9, 11, 11, 13, 13, 15, 15];
const CAMPAIGN_PROGRESS_KEY = 'threeMazeUnlockedLevel';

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
let scene, camera, renderer, controls;
let groundMesh;
let imageTextures = { ground: null, wall: null, sky: null, coin: null, exitRing: null };
let cameraMode = 'follow';
let lastCameraTarget = new THREE.Vector3();
let character, characterParts = {};
let mazeData = { obstacles: [], coins: [], start: null, goal: null, goalRing: null, startRotation: 0 };
let keys = {};
let collectedCoins = 0;
let totalCoins = 0;
let mazeCompleted = false;
let gameStarted = false;
let gamePaused = false;
let pauseStartedAt = 0;
let selectedDifficulty = 'normal';
let selectedGameMode = 'single';
let activeGameMode = 'single';
let campaignLevel = 1;
let unlockedCampaignLevel = 1;
let campaignTimeLimitSeconds = 0;
let campaignLevelStartedAt = 0;
let campaignElapsedSeconds = 0;
let winScreenAction = 'restart';
let gameStartTime = Date.now();
let gameClock;
let animationTime = 0;
let walkCycle = 0;
let cameraZoom = 1;
const highlightedObstacles = new Set();
let fadedCameraWall = null;
let raycaster = new THREE.Raycaster();
const cameraRaycaster = new THREE.Raycaster();
const movementRaycaster = new THREE.Raycaster();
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
const resumeGameButton = document.getElementById('resume-game');
const gameMenuButton = document.getElementById('game-menu-button');
const speedRegulator = document.getElementById('speed-regulator');
const speedValue = document.getElementById('speed-value');
const difficultySection = document.getElementById('difficulty-section');
const modeHelpEl = document.getElementById('mode-help');
const levelIndicatorEl = document.getElementById('level-indicator');
const timerLabelEl = document.getElementById('timer-label');
const winTitleEl = document.getElementById('win-title');
const finalTimeLabelEl = document.getElementById('final-time-label');
const playAgainButton = document.getElementById('play-again-btn');
const cameraModeLabel = document.getElementById('camera-mode-label');

// ============================================================================
// 1. SCENE INITIALIZATION
// ============================================================================
function initScene() {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(COLORS.BACKGROUND);
    // A muted blue-gray fog helps distant walls blend with the panoramic horizon.
    scene.fog = new THREE.Fog(0x46586b, 35, 95);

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
    groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Keep a procedural fallback visible until the local image texture loads.
    createProceduralGroundTexture(groundMesh);

    // Window Resize Handler
    window.addEventListener('resize', onWindowResize);

    // Hide loading screen
    loadingEl.style.display = 'none';

    return { scene, camera, renderer };
}

/**
 * Loads local scene textures. Procedural textures and solid colors remain as fallbacks.
 */
async function loadImageTextures() {
    const loader = new THREE.TextureLoader();
    const load = (path) => new Promise((resolve, reject) => {
        loader.load(path, resolve, undefined, reject);
    });

    const [groundResult, wallResult, skyResult, coinResult, exitRingResult] = await Promise.allSettled([
        load('./textures/dark-weathered-rock.jpg'),
        load('./textures/grey-chiseled-mossy-stone-wall.jpg'),
        load('./textures/horizon_bg.jpeg'),
        load('./textures/brushed-gold-metal.jpg'),
        load('./textures/exit-ring-runes.svg')
    ]);

    function prepareTexture(texture, repeatX, repeatY, mapping = null) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeatX, repeatY);
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        texture.encoding = THREE.sRGBEncoding;
        if (mapping !== null) {
            texture.mapping = mapping;
            texture.needsUpdate = true;
        }
        return texture;
    }

    if (groundResult.status === 'fulfilled') {
        imageTextures.ground = prepareTexture(groundResult.value, 8, 8);
        groundMesh.material.map = imageTextures.ground;
        groundMesh.material.needsUpdate = true;
    } else {
        console.warn('Ground image texture failed to load; using the procedural fallback.', groundResult.reason);
    }

    if (wallResult.status === 'fulfilled') {
        imageTextures.wall = prepareTexture(wallResult.value, 1, 1);
    } else {
        console.warn('Wall image texture failed to load; using the procedural fallback.', wallResult.reason);
    }

    if (skyResult.status === 'fulfilled') {
        imageTextures.sky = prepareTexture(
            skyResult.value,
            1,
            1,
            THREE.EquirectangularReflectionMapping
        );
        scene.background = imageTextures.sky;
    } else {
        console.warn('Horizon background failed to load; using the solid-color background.', skyResult.reason);
    }

    if (coinResult.status === 'fulfilled') {
        imageTextures.coin = prepareTexture(coinResult.value, 1, 1);
    } else {
        console.warn('Coin texture failed to load; using the solid gold material.', coinResult.reason);
    }

    if (exitRingResult.status === 'fulfilled') {
        imageTextures.exitRing = prepareTexture(exitRingResult.value, 1, 1);
    } else {
        console.warn('Exit ring SVG failed to load; using the solid green ring.', exitRingResult.reason);
    }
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

    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.CHARACTER_BODY,
        roughness: 0.55,
        metalness: 0.05
    });
    const legMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.CHARACTER_LEG,
        roughness: 0.62,
        metalness: 0.04
    });
    const headMaterial = new THREE.MeshStandardMaterial({
        color: COLORS.CHARACTER_HEAD,
        roughness: 0.72
    });
    const bootMaterial = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.82 });
    const handMaterial = new THREE.MeshStandardMaterial({ color: 0xf1c7a5, roughness: 0.75 });

    // Main body and belt establish a simple explorer outfit.
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.62), bodyMaterial);
    torso.position.y = 1.38;
    torso.castShadow = true;
    torso.receiveShadow = true;
    character.add(torso);
    characterParts.torso = torso;

    const belt = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.16, 0.66),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    belt.position.y = 0.86;
    character.add(belt);

    // Small backpack on the back (+Z); the visor points forward (-Z).
    const backpack = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.86, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 })
    );
    backpack.position.set(0, 1.43, 0.43);
    backpack.castShadow = true;
    character.add(backpack);

    // Neck, head, helmet, and bright eyes make the facing direction easy to read.
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 12), bodyMaterial);
    neck.position.y = 2.08;
    character.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.72), headMaterial);
    head.position.y = 2.48;
    head.castShadow = true;
    character.add(head);
    characterParts.head = head;

    const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.43, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.48, metalness: 0.12 })
    );
    helmet.scale.y = 0.38;
    helmet.position.set(0, 2.83, 0.02);
    helmet.castShadow = true;
    character.add(helmet);

    const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.22, 0.08),
        new THREE.MeshBasicMaterial({ color: COLORS.CHARACTER_VISOR })
    );
    visor.position.set(0, 2.52, -0.39);
    character.add(visor);
    characterParts.visor = visor;

    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    [-0.14, 0.14].forEach(x => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.025), eyeMaterial);
        eye.position.set(x, 2.52, -0.44);
        character.add(eye);
    });

    // Pivoted arms and legs swing from the shoulder/hip during the walk cycle.
    const armGeometry = new THREE.BoxGeometry(0.32, 0.78, 0.38);
    const legGeometry = new THREE.BoxGeometry(0.38, 0.76, 0.44);
    const handGeometry = new THREE.SphereGeometry(0.17, 12, 8);
    const bootGeometry = new THREE.BoxGeometry(0.42, 0.22, 0.58);

    function addArm(x, side) {
        const arm = new THREE.Group();
        arm.position.set(x, 1.9, 0);
        const sleeve = new THREE.Mesh(armGeometry, bodyMaterial);
        sleeve.position.y = -0.37;
        sleeve.castShadow = true;
        arm.add(sleeve);
        const hand = new THREE.Mesh(handGeometry, handMaterial);
        hand.position.y = -0.78;
        hand.castShadow = true;
        arm.add(hand);
        character.add(arm);
        characterParts[`${side}Arm`] = arm;
    }

    function addLeg(x, side) {
        const leg = new THREE.Group();
        leg.position.set(x, 0.78, 0);
        const trouser = new THREE.Mesh(legGeometry, legMaterial);
        trouser.position.y = -0.37;
        trouser.castShadow = true;
        leg.add(trouser);
        const boot = new THREE.Mesh(bootGeometry, bootMaterial);
        boot.position.set(0, -0.72, -0.08);
        boot.castShadow = true;
        leg.add(boot);
        character.add(leg);
        characterParts[`${side}Leg`] = leg;
    }

    addArm(-0.62, 'left');
    addArm(0.62, 'right');
    addLeg(-0.29, 'left');
    addLeg(0.29, 'right');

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
    const wallTexture = imageTextures.wall || createMasonryTexture();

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
    // Keep the perimeter closed except for a 3-unit exit aligned with the last cell.
    const boundaryLength = size * cell + wallThickness;
    const boundaryMin = -boundaryLength / 2;
    const boundaryMax = boundaryLength / 2;
    const eastWallX = origin + size * cell;
    const exitCellZ = origin + (size - 0.5) * cell;
    const exitWidth = 3.0;
    const exitStart = exitCellZ - exitWidth / 2;
    const exitEnd = exitCellZ + exitWidth / 2;

    addWall(0, origin, boundaryLength, wallThickness);
    addWall(0, origin + size * cell, boundaryLength, wallThickness);
    addWall(origin, 0, wallThickness, boundaryLength);

    const beforeExitLength = exitStart - boundaryMin;
    const afterExitLength = boundaryMax - exitEnd;
    if (beforeExitLength > 0) {
        addWall(eastWallX, (boundaryMin + exitStart) / 2, wallThickness, beforeExitLength);
    }
    if (afterExitLength > 0) {
        addWall(eastWallX, (exitEnd + boundaryMax) / 2, wallThickness, afterExitLength);
    }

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
    const goal = new THREE.Vector3(eastWallX + wallThickness / 2 + 1.2, 0, exitCellZ);

    const startRotation = open[0][0].E ? -Math.PI / 2 : Math.PI;

    // --- Goal Ring (TorusGeometry - one of 4 geometries) ---
    const goalRingGeometry = new THREE.TorusGeometry(CONFIG.GOAL_RADIUS, 0.2, 16, 32);
    const goalRingMaterial = new THREE.MeshBasicMaterial({
        color: imageTextures.exitRing ? 0xffffff : COLORS.GOAL_RING,
        map: imageTextures.exitRing,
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
        color: imageTextures.coin ? 0xffffff : COLORS.COIN,
        map: imageTextures.coin,
        emissive: 0x2a1800,
        roughness: 0.38,
        metalness: 0.55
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

    return { obstacles, coins, start, goal, goalRing, goalColumn, startRotation };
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
        if (gamePaused) {
            if (k === 'Escape') resumeGame();
            return;
        }
        if (k === 'r' && !e.repeat && gameStarted) {
            if (mazeCompleted && activeGameMode === 'single') {
                handleWinScreenAction();
            } else {
                restartGame();
            }
            e.preventDefault();
            return;
        }
        if (k === 'c' && !e.repeat && gameStarted) {
            toggleCameraMode();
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

function loadCampaignProgress() {
    try {
        const savedLevel = Number(window.localStorage.getItem(CAMPAIGN_PROGRESS_KEY));
        if (Number.isInteger(savedLevel)) {
            return THREE.MathUtils.clamp(savedLevel, 1, CAMPAIGN_LEVEL_SIZES.length);
        }
    } catch (error) {
        console.warn('Campaign progress could not be read from local storage.', error);
    }
    return 1;
}

function saveCampaignProgress() {
    try {
        window.localStorage.setItem(CAMPAIGN_PROGRESS_KEY, String(unlockedCampaignLevel));
    } catch (error) {
        console.warn('Campaign progress could not be saved.', error);
    }
}

function formatClock(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function getCampaignTimeLimit(mazeSize) {
    // Give larger levels more time and adjust for the selected movement speed.
    const baseSeconds = 60 + (mazeSize - 7) * 8;
    return Math.round(baseSeconds * (0.21 / CONFIG.MOVE_SPEED));
}

function updateModeHelp() {
    if (selectedGameMode === 'campaign') {
        modeHelpEl.textContent = `10 levels with per-level countdowns. Progress saved through level ${unlockedCampaignLevel}.`;
    } else {
        modeHelpEl.textContent = 'Play one generated maze. Choose a maze size and movement speed.';
    }
}

function setupStartMenu() {
    const gameModeButtons = document.querySelectorAll('[data-game-mode]');
    gameModeButtons.forEach(button => {
        button.addEventListener('click', () => {
            selectedGameMode = button.dataset.gameMode;
            difficultySection.hidden = selectedGameMode === 'campaign';
            gameModeButtons.forEach(option => {
                option.setAttribute('aria-pressed', String(option === button));
            });
            updateModeHelp();
        });
    });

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
    resumeGameButton.addEventListener('click', resumeGame);
    gameMenuButton.addEventListener('click', openGameMenu);
}

function startGame() {
    const renderLoopAlreadyRunning = gameStarted;
    if (renderLoopAlreadyRunning) clearCurrentMaze();

    gamePaused = false;
    activeGameMode = selectedGameMode;
    CONFIG.MOVE_SPEED = Number(speedRegulator.value);
    campaignElapsedSeconds = 0;

    if (activeGameMode === 'campaign') {
        campaignLevel = unlockedCampaignLevel;
        beginLevel(CAMPAIGN_LEVEL_SIZES[campaignLevel - 1]);
    } else {
        campaignLevel = 0;
        beginLevel(DIFFICULTIES[selectedDifficulty].mazeSize);
    }

    if (!renderLoopAlreadyRunning) animate();
}

function beginLevel(mazeSize) {
    CONFIG.MAZE_SIZE = mazeSize;
    mazeData = createMaze();

    character.position.copy(mazeData.start);
    character.rotation.y = mazeData.startRotation;
    character.updateMatrixWorld(true);
    camera.position.copy(CONFIG.CAMERA_OFFSET.clone().multiplyScalar(cameraZoom).applyMatrix4(character.matrixWorld));
    controls.target.set(character.position.x, character.position.y + 1.5, character.position.z);
    lastCameraTarget.copy(character.position);
    camera.lookAt(controls.target);
    controls.enabled = cameraMode === 'orbit';
    controls.update();

    collectedCoins = 0;
    mazeCompleted = false;
    gameStarted = true;
    gameStartTime = Date.now();
    campaignLevelStartedAt = performance.now();
    campaignTimeLimitSeconds = activeGameMode === 'campaign'
        ? getCampaignTimeLimit(mazeSize)
        : 0;
    gameClock = new THREE.Clock();
    walkCycle = 0;
    animationTime = 0;
    intersectedCoin = null;
    gamePaused = false;
    pauseStartedAt = 0;
    timerEl.classList.remove('urgent');
    timerLabelEl.textContent = activeGameMode === 'campaign' ? 'Time Left' : 'Timer';
    levelIndicatorEl.textContent = activeGameMode === 'campaign'
        ? `Level ${campaignLevel} / ${CAMPAIGN_LEVEL_SIZES.length} · Reach the exit`
        : 'Single Maze · Navigate to the green exit';
    startMenu.style.display = 'none';
    resumeGameButton.hidden = true;
    startGameButton.textContent = 'Start Game';
    gameMenuButton.hidden = false;
    winScreen.style.display = 'none';
    statusEl.style.display = 'none';
}

function openGameMenu() {
    if (!gameStarted || gamePaused) return;

    gamePaused = true;
    pauseStartedAt = performance.now();
    Object.keys(keys).forEach(key => { keys[key] = false; });
    resumeGameButton.hidden = false;
    startGameButton.textContent = 'Start New Game';
    startMenu.style.display = 'flex';
}

function resumeGame() {
    if (!gamePaused || mazeCompleted) return;

    const pausedFor = performance.now() - pauseStartedAt;
    if (activeGameMode === 'campaign') {
        campaignLevelStartedAt += pausedFor;
    } else {
        gameStartTime += pausedFor;
    }

    gamePaused = false;
    pauseStartedAt = 0;
    gameClock = new THREE.Clock();
    Object.keys(keys).forEach(key => { keys[key] = false; });
    resumeGameButton.hidden = true;
    startGameButton.textContent = 'Start Game';
    startMenu.style.display = 'none';
}

function toggleCameraMode() {
    cameraMode = cameraMode === 'follow' ? 'orbit' : 'follow';
    controls.enabled = cameraMode === 'orbit';

    const target = character.position.clone();
    target.y += 1.5;
    controls.target.copy(target);
    lastCameraTarget.copy(character.position);
    controls.update();

    if (cameraModeLabel) {
        cameraModeLabel.textContent = cameraMode === 'follow' ? 'Follow (C)' : 'Orbit (C)';
    }
    showStatus(cameraMode === 'follow' ? 'Follow camera enabled' : 'Orbit camera enabled', 'info');
}

function onCameraZoom(event) {
    // OrbitControls handles the wheel when orbit mode is active.
    if (cameraMode === 'orbit') return;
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

function highlightObstacle(obstacle) {
    obstacle.mesh.material.color.setHex(COLORS.WALL_HIGHLIGHT);
    obstacle.highlightUntil = Date.now() + 350;
    highlightedObstacles.add(obstacle);
}

/**
 * Casts a few short rays in the intended movement direction to stop before a wall.
 * Side rays help account for the player's width; AABB remains as a backup check.
 */
function checkMovementRaycast(direction, moveDistance) {
    const sideDirection = new THREE.Vector3(-direction.z, 0, direction.x).normalize();
    const sideOffsets = [0, -0.55, 0.55];
    const wallMeshes = mazeData.obstacles.map(obstacle => obstacle.mesh);
    const rayDistance = moveDistance + CONFIG.COLLISION_MARGIN;

    for (const sideOffset of sideOffsets) {
        const origin = character.position.clone();
        origin.y += 1.2;
        origin.addScaledVector(direction, 0.5);
        origin.addScaledVector(sideDirection, sideOffset);

        movementRaycaster.set(origin, direction);
        movementRaycaster.near = 0;
        movementRaycaster.far = rayDistance;
        const hit = movementRaycaster.intersectObjects(wallMeshes, false)[0];
        if (hit) {
            const obstacle = mazeData.obstacles.find(item => item.mesh === hit.object);
            if (obstacle) highlightObstacle(obstacle);
            return true;
        }
    }

    return false;
}

/**
 * Backup collision check using expanded axis-aligned bounding boxes.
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
            highlightObstacle(obs);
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
function tryMoveVector(deltaX, deltaZ) {
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance < 0.0001) return false;

    const direction = new THREE.Vector3(deltaX / distance, 0, deltaZ / distance);
    if (checkMovementRaycast(direction, distance)) return false;

    const previousPosition = character.position.clone();
    character.position.x += deltaX;
    character.position.z += deltaZ;
    character.updateMatrixWorld(true);

    if (checkCollision(character.position)) {
        character.position.copy(previousPosition);
        character.updateMatrixWorld(true);
        return false;
    }

    return true;
}

function updateCharacter(deltaTime) {
    if (!gameStarted || mazeCompleted) return;

    const delta = Math.min(deltaTime, 0.05); // Avoid a large movement step after a pause/tab switch.
    const previousPosition = character.position.clone();
    const turnInput = Number(keys.a || keys.ArrowLeft) - Number(keys.d || keys.ArrowRight);
    const moveInput = Number(keys.w || keys.ArrowUp) - Number(keys.s || keys.ArrowDown);

    // Scale the original 60 Hz tuning values by elapsed time for steady movement on different displays.
    character.rotation.y += turnInput * CONFIG.TURN_SPEED * 60 * delta;
    character.updateMatrixWorld(true);

    if (moveInput !== 0) {
        const stepDistance = CONFIG.MOVE_SPEED * 60 * delta * moveInput;
        const moveDirection = new THREE.Vector3(0, 0, -Math.sign(stepDistance))
            .applyQuaternion(character.quaternion)
            .normalize();
        const intendedMove = moveDirection.multiplyScalar(Math.abs(stepDistance));

        // Try the desired diagonal/forward movement first.
        if (!tryMoveVector(intendedMove.x, intendedMove.z)) {
            // If blocked, try its world X and Z parts independently to slide along the wall.
            const axisMoves = [
                { x: intendedMove.x, z: 0 },
                { x: 0, z: intendedMove.z }
            ].sort((first, second) =>
                Math.hypot(second.x, second.z) - Math.hypot(first.x, first.z)
            );

            for (const axisMove of axisMoves) {
                tryMoveVector(axisMove.x, axisMove.z);
            }
        }
    }

    const movedDistance = character.position.distanceTo(previousPosition);

    if (movedDistance > 0) {
        // Tie the walk cycle to distance moved so it stays consistent with movement speed.
        walkCycle += movedDistance * 1.2;
        characterParts.leftLeg.rotation.x = Math.sin(walkCycle) * 0.55;
        characterParts.rightLeg.rotation.x = -Math.sin(walkCycle) * 0.55;
        characterParts.leftArm.rotation.x = -Math.sin(walkCycle) * 0.4;
        characterParts.rightArm.rotation.x = Math.sin(walkCycle) * 0.4;
        characterParts.torso.rotation.x = Math.sin(walkCycle * 2) * 0.025;
    } else {
        // Return limbs and torso to a relaxed idle pose when not moving.
        characterParts.leftLeg.rotation.x = 0;
        characterParts.rightLeg.rotation.x = 0;
        characterParts.leftArm.rotation.x = 0;
        characterParts.rightArm.rotation.x = 0;
        characterParts.torso.rotation.x = 0;
    }

    // Update hover highlighting and collect coins automatically on contact.
    updateRaycasting();
    collectNearbyCoins();

    // Check goal reached
    if (!mazeCompleted && character.position.distanceTo(mazeData.goal) < 0.85) {
        completeMaze();
    }
}

// ============================================================================
// 7. CAMERA FOLLOW SYSTEM
// ============================================================================
function setCameraWallFade(wall, shouldFade) {
    if (!wall) return;
    const material = wall.material;

    if (shouldFade) {
        if (!wall.userData.cameraMaterialState) {
            wall.userData.cameraMaterialState = {
                transparent: material.transparent,
                opacity: material.opacity,
                depthWrite: material.depthWrite
            };
        }
        material.transparent = true;
        material.opacity = 0.2;
        material.depthWrite = false;
    } else if (wall.userData.cameraMaterialState) {
        const original = wall.userData.cameraMaterialState;
        material.transparent = original.transparent;
        material.opacity = original.opacity;
        material.depthWrite = original.depthWrite;
        delete wall.userData.cameraMaterialState;
    }

    material.needsUpdate = true;
}

/** Fade only the wall between the player and camera, keeping the rest of the maze solid. */
function updateCameraOcclusion() {
    if (!gameStarted || !character || !mazeData.obstacles.length) return;

    const focus = new THREE.Vector3(
        character.position.x,
        character.position.y + 1.5,
        character.position.z
    );
    const direction = camera.position.clone().sub(focus);
    const cameraDistance = direction.length();
    direction.normalize();

    cameraRaycaster.set(focus, direction);
    cameraRaycaster.near = 0.1;
    cameraRaycaster.far = cameraDistance;

    const wallMeshes = mazeData.obstacles.map(obstacle => obstacle.mesh);
    const intersections = cameraRaycaster.intersectObjects(wallMeshes, false);
    const blockingWall = intersections.length ? intersections[0].object : null;

    if (blockingWall === fadedCameraWall) return;

    if (fadedCameraWall) setCameraWallFade(fadedCameraWall, false);
    fadedCameraWall = blockingWall;
    if (fadedCameraWall) setCameraWallFade(fadedCameraWall, true);
}

function updateFollowCamera(deltaTime) {
    character.updateMatrixWorld(true);

    if (cameraMode === 'follow') {
        const desiredPosition = CONFIG.CAMERA_OFFSET.clone()
            .multiplyScalar(cameraZoom)
            .applyMatrix4(character.matrixWorld);
        // Preserve the familiar 0.1 lerp at 60 Hz across different frame rates.
        const followAmount = 1 - Math.pow(1 - CONFIG.CAMERA_SMOOTHNESS, deltaTime * 60);
        camera.position.lerp(desiredPosition, followAmount);
        camera.lookAt(character.position.x, character.position.y + 1.5, character.position.z);
        controls.target.set(character.position.x, character.position.y + 1.5, character.position.z);
    } else {
        // Keep the orbit target centered on the player as they move through the maze.
        const movement = character.position.clone().sub(lastCameraTarget);
        camera.position.add(movement);
        controls.target.add(movement);
        controls.update();
    }

    lastCameraTarget.copy(character.position);
}

// ============================================================================
// 8. CONTINUOUS ANIMATIONS
// ============================================================================
function updateAnimations(deltaTime) {
    animationTime += deltaTime * 1.2;

    // Goal ring rotation (continuous animation)
    if (mazeData.goalRing) {
        mazeData.goalRing.rotation.z += 0.6 * deltaTime;
        mazeData.goalRing.rotation.y += 0.3 * deltaTime;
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
        coinMesh.rotation.z += 1.2 * deltaTime;
    });
}

// ============================================================================
// 9. TIMER & UI UPDATES
// ============================================================================
function updateTimer() {
    if (!gameStarted || mazeCompleted) return;

    if (activeGameMode === 'campaign') {
        const elapsed = (performance.now() - campaignLevelStartedAt) / 1000;
        const remaining = Math.max(0, campaignTimeLimitSeconds - elapsed);
        timerEl.textContent = formatClock(Math.ceil(remaining));
        timerEl.classList.toggle('urgent', remaining <= 10);
        if (remaining <= 0) expireCampaignLevel();
        return;
    }

    const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
    timerEl.textContent = formatClock(elapsed);
    timerEl.classList.remove('urgent');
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

function expireCampaignLevel() {
    mazeCompleted = true;
    winScreenAction = 'retry';
    winTitleEl.textContent = `Time's up — Level ${campaignLevel}`;
    finalCoinsEl.textContent = `${collectedCoins} / ${totalCoins}`;
    finalTimeLabelEl.textContent = 'Time Limit';
    finalTimeEl.textContent = formatClock(campaignTimeLimitSeconds);
    playAgainButton.textContent = `Retry Level ${campaignLevel}`;
    winScreen.style.display = 'flex';
    showStatus('Time expired. Retry this level to continue.', 'error');
}

function completeMaze() {
    mazeCompleted = true;
    const elapsedSeconds = activeGameMode === 'campaign'
        ? Math.floor((performance.now() - campaignLevelStartedAt) / 1000)
        : Math.floor((Date.now() - gameStartTime) / 1000);

    finalCoinsEl.textContent = `${collectedCoins} / ${totalCoins}`;
    finalTimeEl.textContent = formatClock(elapsedSeconds);
    finalTimeLabelEl.textContent = activeGameMode === 'campaign' ? 'Level Time' : 'Time';

    if (activeGameMode === 'campaign') {
        campaignElapsedSeconds += elapsedSeconds;
        if (campaignLevel < CAMPAIGN_LEVEL_SIZES.length) {
            unlockedCampaignLevel = Math.max(unlockedCampaignLevel, campaignLevel + 1);
            saveCampaignProgress();
            updateModeHelp();
            winTitleEl.textContent = `Level ${campaignLevel} Complete!`;
            playAgainButton.textContent = `Continue to Level ${campaignLevel + 1}`;
            winScreenAction = 'next';
        } else {
            winTitleEl.textContent = '🎉 Campaign Complete!';
            finalTimeLabelEl.textContent = 'Total Campaign Time';
            finalTimeEl.textContent = formatClock(campaignElapsedSeconds);
            playAgainButton.textContent = 'Play Campaign Again';
            winScreenAction = 'replay';
        }
    } else {
        winTitleEl.textContent = '🎉 Maze Complete!';
        playAgainButton.textContent = 'Main Menu';
        winScreenAction = 'main-menu';
    }

    winScreen.style.display = 'flex';
    showStatus('Maze complete!', 'success');
}

function clearCurrentMaze() {
    if (fadedCameraWall) {
        setCameraWallFade(fadedCameraWall, false);
        fadedCameraWall = null;
    }

    const geometries = new Set();
    const materials = new Set();
    const mazeTextures = new Set();
    const sharedTextures = new Set(Object.values(imageTextures).filter(Boolean));
    const textureProperties = [
        'map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap',
        'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap'
    ];
    const mazeObjects = [
        ...mazeData.obstacles.map(obstacle => obstacle.mesh),
        ...mazeData.coins,
        mazeData.goalRing,
        mazeData.goalColumn
    ].filter(Boolean);

    mazeObjects.forEach(root => {
        scene.remove(root);
        root.traverse(object => {
            if (object.geometry) geometries.add(object.geometry);
            if (object.material) {
                const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
                objectMaterials.forEach(material => {
                    materials.add(material);
                    textureProperties.forEach(property => {
                        const texture = material[property];
                        if (texture && !sharedTextures.has(texture)) mazeTextures.add(texture);
                    });
                });
            }
        });
    });

    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    mazeTextures.forEach(texture => texture.dispose());
    highlightedObstacles.clear();
    intersectedCoin = null;
}

function restartGame() {
    if (!gameStarted) return;
    clearCurrentMaze();
    beginLevel(CONFIG.MAZE_SIZE);
}

function handleWinScreenAction() {
    winScreen.style.display = 'none';

    if (winScreenAction === 'next') {
        campaignLevel++;
        clearCurrentMaze();
        beginLevel(CAMPAIGN_LEVEL_SIZES[campaignLevel - 1]);
    } else if (winScreenAction === 'replay') {
        campaignLevel = 1;
        campaignElapsedSeconds = 0;
        clearCurrentMaze();
        beginLevel(CAMPAIGN_LEVEL_SIZES[0]);
    } else if (winScreenAction === 'main-menu') {
        // Keep the completed scene behind the menu, but don't offer Resume after winning.
        gamePaused = true;
        pauseStartedAt = 0;
        resumeGameButton.hidden = true;
        gameMenuButton.hidden = true;
        startGameButton.textContent = 'Start Game';
        startMenu.style.display = 'flex';
        statusEl.style.display = 'none';
    } else {
        // A timed campaign retry restarts the current level.
        restartGame();
    }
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
    if (gamePaused) {
        renderer.render(scene, camera);
        return;
    }
    const deltaTime = Math.min(gameClock.getDelta(), 0.05);
    updateCharacter(deltaTime);
    updateFollowCamera(deltaTime);
    updateCameraOcclusion();
    updateWallHighlights();
    updateAnimations(deltaTime);
    updateTimer();

    renderer.render(scene, camera);
}

// ============================================================================
// INITIALIZATION
// ============================================================================
async function main() {
    initScene();
    character = createCharacter();

    // OrbitControls provides the required rotate, pan, and zoom camera mode.
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = true;
    controls.minDistance = 3;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.enabled = false; // Follow camera is the default gameplay view.

    unlockedCampaignLevel = loadCampaignProgress();
    keys = setupControls();
    setupStartMenu();
    updateModeHelp();
    startGameButton.disabled = true;
    startGameButton.textContent = 'Loading textures...';

    // Wait for image textures before gameplay; procedural textures remain as fallback.
    await loadImageTextures();
    startGameButton.disabled = false;
    startGameButton.textContent = 'Start Game';

    // Wire up completion actions (can't use inline handlers with ES modules).
    playAgainButton.addEventListener('click', handleWinScreenAction);
}

// Start the game
main();