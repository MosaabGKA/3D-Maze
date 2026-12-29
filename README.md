# 3D Maze Adventure

**CSCI452 Computer Graphics Project - Fall 2026**  
An interactive 3D maze game built with Three.js

---

## Project Overview

This project implements a fully playable 3D maze adventure game where players navigate through a procedurally generated maze to collect coins and reach the exit. The project demonstrates core computer graphics concepts including scene management, lighting, shadows, animation, collision detection, and user interaction.

### Features

- **Procedural Maze Generation** - Perfect maze using DFS recursive backtracking, ending at a real opening in the outer wall
- **Game Modes** - Play a single maze or enter the 10-level timed Level Run campaign
- **Difficulty Selection** - Choose Easy (7×7), Normal (11×11), or Hard (15×15) for single-maze mode
- **Sequential Progression** - Reach each exit to unlock the next campaign level; unlocked progress is saved locally
- **Speed Regulator** - Adjust movement speed via slider before starting
- **Character Navigation** - Frame-rate-independent WASD/Arrow movement and turning with collision checks
- **Explorer Character** - Simple articulated model with helmet, visor, backpack, boots, and swinging arms/legs
- **In-Game Menu** - Reopen the start menu to resume a paused game or start a new one
- **Camera Modes** - Smooth follow or OrbitControls mode (C toggles); a wall blocking the camera view fades temporarily without losing its collision
- **Collision Detection** - Movement raycasts stop the player before walls; AABB checks cover corners with visual feedback
- **Coin Collection** - Automatic collection by walking near coins (proximity-based)
- **Raycasting Interaction** - Coin hover highlighting with emissive color change
- **Timer & Score** - Elapsed timer in single mode, per-level countdown in Level Run, and coin counter
- **Dynamic Lighting** - Ambient, Hemisphere, and Directional lights with soft shadows
- **Realistic Rendering** - PBR materials, sRGB encoding, ACES filmic tone mapping
- **Image Textures** - Local floor, chiseled mossy wall, brushed-gold coin, and panoramic sky textures, plus an original SVG exit-ring pattern
- **Continuous Animations** - Rotating/pulsing goal ring, floating/rotating coins, walking animation
- **Responsive UI** - Start menu, clean overlay with controls reference, win screen

---

## Requirements Compliance

### Technical Requirements

| Requirement | Implementation |
|-------------|----------------|
| **Scene Initialization** | Three.js Scene, PerspectiveCamera, WebGLRenderer with `requestAnimationFrame` loop |
| **Camera Controls** | Follow camera plus OrbitControls mode for rotation, panning, and zoom; press C to toggle |
| **4+ Geometries** | BoxGeometry/BoxBufferGeometry (walls, character), TorusGeometry (goal ring), PlaneGeometry (ground), CylinderGeometry (coins, goal column) |
| **2+ Light Types** | AmbientLight, HemisphereLight, DirectionalLight (with shadows) |
| **Shadows** | Enabled on renderer, lights, ground, walls, character, coins (PCFSoftShadowMap 2048×2048) |
| **Code Structure** | Modular functions with extensive comments |
| **Raycasting** | `THREE.Raycaster` checks movement toward walls, highlights coins, and finds camera-obstructing walls; AABB (`THREE.Box3`) is a collision backup |

### Visual & Creative Requirements

| Requirement | Implementation |
|-------------|----------------|
| **3+ Material Types** | MeshBasicMaterial (goal ring), MeshPhongMaterial (goal column), MeshStandardMaterial (ground, walls, character, coins - PBR) |
| **Color Palette** | Cohesive slate/blue/amber/green theme with hex codes |
| **Texture Mapping** | Local floor, wall, and coin images plus a panoramic sky are loaded with `THREE.TextureLoader`; the exit ring uses an original SVG texture |
| **Continuous Animation** | Goal ring rotation/pulse, coin float/rotate, character walk cycle |
| **Scene Theme** | 3D Maze Adventure with clear visual hierarchy |

---

## Getting Started

### Prerequisites

- Modern web browser with WebGL support (Chrome, Firefox, Safari, Edge)
- Local web server (required for ES modules)

### Installation & Running

#### Option 1: VS Code Live Server (Recommended)
1. Open the `3D-Maze` folder in VS Code
2. Install "Live Server" extension if not already installed
3. Right-click `index.html` → "Open with Live Server"

#### Option 2: Python HTTP Server
```bash
cd 3D-Maze
python3 -m http.server 8000
# Open http://localhost:8000 in browser
```

#### Option 3: Node.js http-server
```bash
cd 3D-Maze
npx http-server
# Open provided URL in browser
```

#### Option 4: Any Static Server
Serve the `3D-Maze` directory with any static file server.

---

## Controls

| Action | Keys |
|--------|------|
| **Move Forward** | W / ↑ |
| **Move Backward** | S / ↓ |
| **Turn Left** | A / ← |
| **Turn Right** | D / → |
| **Toggle Follow / Orbit Camera** | C (during gameplay) |
| **Orbit Camera** | Mouse drag (left button) while Orbit mode is active |
| **Pan Camera** | Mouse drag (right button) while Orbit mode is active |
| **Zoom Camera** | Mouse scroll wheel |
| **Open Menu / Pause** | Menu button in the top HUD |
| **Resume** | Resume Game button or Escape |
| **Start a Different Game** | Choose options in the menu, then Start New Game |
| **Restart Game / Current Level** | R (during gameplay; after a single-maze win, R opens the main menu) |
| **Return to Main Menu after Single-Maze Win** | Main Menu button on the result screen |
| **Continue / Retry Campaign Level** | Button on the level result screen |
| **Collect Coin** | Walk near it (auto-collect) |
| **Hover Coin** | Mouse over (highlight) |

---

## Game Modes and Start Menu

### Single Maze
Choose one difficulty before starting:

| Difficulty | Maze Size | Default Speed |
|------------|-----------|---------------|
| Easy | 7 × 7 | 0.16 |
| Normal | 11 × 11 | 0.21 |
| Hard | 15 × 15 | 0.25 |

The timer counts up in this mode. Use the movement speed slider (0.12–0.32) to adjust the selected difficulty's default speed. After reaching the exit, the result screen's Main Menu button returns to mode and difficulty selection.

### Level Run Campaign
- Complete **10 consecutive levels** by reaching each level's exit. The next level unlocks after the previous one is completed.
- Maze sizes increase in steps: **7, 7, 9, 9, 11, 11, 13, 13, 15, 15** cells per side.
- Each level has its own countdown. Larger mazes receive more time, and the time allowance adjusts for the selected movement speed. Opening the in-game menu pauses the countdown.
- Running out of time shows a retry screen for that level. Retrying builds a fresh maze of the same size.
- The highest unlocked level is saved in browser local storage; starting Level Run resumes from that unlocked level.
- The final level shows the total time accumulated across levels completed in that run.

---

## Project Structure

```
3D-Maze/
├── index.html      # Main HTML file with UI overlay & start menu
├── main.js         # Complete game implementation (ES Module)
├── textures/       # Local image textures used by the scene
│   ├── floor_texture.jpeg
│   ├── grey-chiseled-mossy-stone-wall.jpg
│   ├── brushed-gold-metal.jpg
│   ├── horizon_bg.jpeg
│   └── exit-ring-runes.svg
├── README.md       # Setup, controls, and project details
└── TODO.md         # Prioritized improvement plan
```

### File Descriptions

- **index.html** - Contains the game canvas, mode/difficulty/speed start menu, UI overlay, campaign progress indicators, win/timeout screens, and loading spinner. Uses vanilla CSS for styling.
- **main.js** - Single-file implementation containing all game logic:
  - Scene initialization (renderer, camera, lights, ground)
  - Character creation (hierarchical model with walking animation)
  - Maze generation (DFS perfect maze algorithm with difficulty sizes)
  - Input handling (keyboard + mouse zoom)
  - Collision detection (AABB bounding boxes with visual feedback)
  - Raycasting (coin hover highlighting)
  - Proximity-based coin collection
  - Camera follow system with zoom
  - Continuous animations
  - Game state management (timer, coin count, completion and timeout screens)
  - Single-maze and 10-level campaign modes with saved unlock progress
  - Difficulty presets and configurable movement speed

---

## Technical Implementation Details

### Maze Generation Algorithm
Uses **Depth-First Search (Recursive Backtracking)** to generate a perfect maze:
1. Start at cell (0,0), mark as visited
2. Randomly choose unvisited neighbor
3. Carve passage between current and neighbor
4. Push neighbor to stack, repeat
5. Backtrack when no unvisited neighbors
6. Result: Single unique path between any two cells

The last cell connects through a 3-unit opening in the east boundary. The green ring and goal marker sit just outside this opening, so the player must leave the maze to complete it.

### Collision Detection
- **Movement raycasts**: Before each forward/backward step, center and side rays check for a wall in the intended direction.
- **AABB backup**: Expanded `THREE.Box3` wall bounds catch corners and contacts missed by the rays.
- **Axis sliding**: If a full movement step hits a wall, try the X and Z parts separately, larger component first, so a free component can still move along the wall.
- **AABB backup**: If an individual component still intersects a wall, restore that component while keeping the player's turn.
- **Visual Feedback**: Walls flash yellow for 350ms on collision

### Character and Movement
- The player is a `THREE.Group` composed of simple box, sphere, and cylinder meshes: body, helmet/visor, eyes, backpack, belt, arms, legs, hands, and boots.
- The arms and legs are attached to shoulder/hip pivot groups and swing in opposite phases while walking.
- W/S move along the character's facing direction; A/D turn left/right. Arrow keys are supported too.
- Movement and turning scale with `THREE.Clock` delta while preserving the current speed-slider tuning at 60 Hz.
- A blocked move attempts separate world X/Z steps, allowing simple wall sliding; turning stays responsive even when both components are blocked.

### Coin Interaction
- **Proximity Collection**: Coins auto-collect when character enters pickup radius (1.1 units)
- **Raycasting Hover**: Mouse hover highlights coin by changing emissive color
- **Visual Feedback**: Status message on collection

### Camera System
- **Follow Mode**: Camera smoothly follows behind the character and zooms with the mouse wheel.
- **Orbit Mode**: Three.js `OrbitControls` provides mouse rotation, panning, and zoom around the character.
- **Toggle**: Press C during gameplay to switch between modes.
- **Orbit target**: Tracks the character as it moves through the maze.
- **Wall visibility assist**: A ray from the player to the camera detects the nearest intervening wall and fades it temporarily. The wall remains solid for collision and returns to normal when it no longer blocks the view.

### Lighting & Shadows
- **AmbientLight**: Base illumination (0.2 intensity)
- **HemisphereLight**: Sky/ground fill (0.6 intensity, sky #dbeafe, ground #40352b)
- **DirectionalLight**: Warm sun key light (1.0 intensity, #ffedcc) with PCFSoftShadowMap
- **Shadow Recipients**: Ground, walls, character, coins
- **Shadow Casters**: Walls, character, coins, goal elements
- **Renderer**: sRGB encoding, ACESFilmicToneMapping, exposure 0.9

### Textures
- **Ground**: `textures/floor_texture.jpeg`, loaded with `THREE.TextureLoader` and repeated across the floor.
- **Walls**: `textures/grey-chiseled-mossy-stone-wall.jpg`, loaded with `THREE.TextureLoader`; wall UVs are scaled to wall dimensions.
- **Coins**: `textures/brushed-gold-metal.jpg` maps to the coin cylinders, with gold material color retained as a fallback.
- **Exit Ring**: `textures/exit-ring-runes.svg` is an original repeating green rune design mapped onto the torus; a solid green ring is the fallback.
- **Sky**: `textures/horizon_bg.jpeg`, loaded as an equirectangular scene background; the image is 16:9, so verify its horizon framing in the browser.
- **Fallbacks**: Procedural canvas textures remain for the ground and walls if their local images cannot be loaded; a solid scene color remains if the sky image fails.
- **Color handling**: Image textures use sRGB encoding, repeat wrapping where appropriate, and renderer-supported anisotropy.
- **Asset note**: Verify and document the image sources/licenses before distributing or submitting the repository.

---

## Design Decisions

### Color Palette (Hex Codes)
```
Background:    #0f172a (Slate 950)
Ground:        Texture-defined (base #1e293b)
Walls:         Texture-defined (base #34393e)
Character:     #3b82f6 (Blue 500) / #2563eb (Blue 600)
Coins:         Brushed gold image texture
Goal:          Green SVG rune pattern / #86efac goal column
UI Accent:     #38bdf8 (Sky 400)
Collision:     #facc15 (Yellow 400)
```

### Geometry Choices
- **BoxGeometry / BoxBufferGeometry**: Walls, character body parts
- **PlaneGeometry**: Ground plane (large, with fog for depth)
- **TorusGeometry**: Goal ring (distinctive portal shape)
- **CylinderGeometry**: Coins (flat = coin), Goal column
- **All built-in Three.js geometries** - no external models needed

### Material Choices
- **MeshStandardMaterial**: Ground, walls, character, coins (PBR, proper light response)
- **MeshPhongMaterial**: Goal column (specular highlights, transparent)
- **MeshBasicMaterial**: Goal ring (unlit, displays the original SVG rune texture)
- **MeshStandardMaterial with emissive**: Coins (glow effect)

---

## Known Issues / Limitations

1. **No physics engine** - Step-based raycast/AABB checks provide basic axis sliding, but not full physical wall response
2. **Fixed maze sizes per difficulty** - Easy (7×7), Normal (11×11), Hard (15×15)
3. **Single Environment** - There is only one environment for playing (single maze theme)
4. **No mobile touch controls** - Desktop keyboard/mouse only
5. **Orbit camera can still enter maze walls**; the wall between the player and camera fades, but full camera collision avoidance is not implemented

---

## Learning Outcomes Demonstrated

- Three.js scene graph management
- Lighting models (ambient, hemisphere, directional, shadows)
- Material types and PBR properties
- Geometry creation, UV manipulation, and composition
- Animation loop and time-based updates
- User input handling (keyboard, mouse wheel, mouse move)
- Raycasting for 3D interaction (hover feedback)
- Collision detection algorithms (AABB with predictive check)
- Procedural content generation (maze + textures)
- Camera control systems (follow + zoom)
- Tone mapping and color management (sRGB, ACES Filmic)
- Code organization and documentation

---

## Authors

- **Mosaab Abdelaleem, 231001602**
- **Ahmed Usama Tiba, 221000769**
- **Menna Mohamed, 231001531**
- **Yahya Abdallah, 231001212**
