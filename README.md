# 3D Maze Adventure

**CSCI452 Computer Graphics Project - Fall 2026**  
An interactive 3D maze game built with Three.js

---

## Project Overview

This project implements a fully playable 3D maze adventure game where players navigate through a procedurally generated maze to collect coins and reach the exit. The project demonstrates core computer graphics concepts including scene management, lighting, shadows, animation, collision detection, and user interaction.

### Features

- **Procedural Maze Generation** - Perfect maze using DFS recursive backtracking algorithm
- **Difficulty Selection** - Choose Easy (7×7), Normal (11×11), or Hard (15×15) maze before starting
- **Speed Regulator** - Adjust movement speed via slider before starting
- **Character Navigation** - WASD/Arrow keys for movement and turning with smooth follow camera
- **Camera Zoom** - Mouse scroll wheel to zoom in/out
- **Collision Detection** - Bounding box (AABB) collision with walls with visual feedback
- **Coin Collection** - Automatic collection by walking near coins (proximity-based)
- **Raycasting Interaction** - Coin hover highlighting with emissive color change
- **Timer & Score** - Real-time timer and coin counter
- **Dynamic Lighting** - Ambient, Hemisphere, and Directional lights with soft shadows
- **Realistic Rendering** - PBR materials, sRGB encoding, ACES filmic tone mapping
- **Procedural Textures** - Canvas-based stone ground texture and masonry wall texture
- **Continuous Animations** - Rotating/pulsing goal ring, floating/rotating coins, walking animation
- **Responsive UI** - Start menu, clean overlay with controls reference, win screen

---

## Requirements Compliance

### Technical Requirements

| Requirement | Implementation |
|-------------|----------------|
| **Scene Initialization** | Three.js Scene, PerspectiveCamera, WebGLRenderer with `requestAnimationFrame` loop |
| **Camera Follow** | Smooth third-person camera lerps to character-relative offset with zoom |
| **4+ Geometries** | BoxGeometry (walls, character), TorusGeometry (goal ring), PlaneGeometry (ground), CylinderGeometry (coins, goal column), BoxBufferGeometry (walls) |
| **2+ Light Types** | AmbientLight, HemisphereLight, DirectionalLight (with shadows) |
| **Shadows** | Enabled on renderer, lights, ground, walls, character, coins (PCFSoftShadowMap 2048×2048) |
| **Code Structure** | Modular functions with extensive comments |
| **Raycasting** | Coin hover highlighting; AABB collision detection |

### Visual & Creative Requirements

| Requirement | Implementation |
|-------------|----------------|
| **3+ Material Types** | MeshBasicMaterial (goal ring), MeshPhongMaterial (goal column), MeshStandardMaterial (ground, walls, character, coins - PBR) |
| **Color Palette** | Cohesive slate/blue/amber/green theme with hex codes |
| **External Texture** | Procedural canvas-based stone texture (ground) and masonry texture (walls) |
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
| **Zoom Camera** | Mouse Scroll Wheel |
| **Restart Game** | R (during gameplay) |
| **Collect Coin** | Walk near it (auto-collect) |
| **Hover Coin** | Mouse over (highlight) |

---

## Start Menu

Choose a difficulty before starting:

| Difficulty | Maze Size | Default Speed |
|------------|-----------|---------------|
| Easy | 7 × 7 | 0.16 |
| Normal | 11 × 11 | 0.21 |
| Hard | 15 × 15 | 0.25 |

Use the movement speed slider (0.12–0.32) to adjust the selected difficulty's default speed before you begin.

---

## Project Structure

```
3D-Maze/
├── index.html      # Main HTML file with UI overlay & start menu
├── main.js         # Complete game implementation (ES Module)
└── README.md       # This file
```

### File Descriptions

- **index.html** - Contains the game canvas, start menu (difficulty + speed), UI overlay (timer, coin counter, controls reference), win screen, and loading spinner. Uses vanilla CSS for styling.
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
  - Game state management (timer, score, win/lose)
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

### Collision Detection
- **Bounding Box (AABB)**: Each wall and the character have `THREE.Box3` bounds
- **Predictive Check**: Before committing movement, test if new transform would intersect any wall
- **Rollback**: Restore previous position and rotation on collision
- **Visual Feedback**: Walls flash yellow for 350ms on collision

### Coin Interaction
- **Proximity Collection**: Coins auto-collect when character enters pickup radius (1.1 units)
- **Raycasting Hover**: Mouse hover highlights coin by changing emissive color
- **Visual Feedback**: Status message on collection

### Camera System
- **Follow Camera**: Position calculated from character's world matrix + offset + zoom
- **Smooth Lerp**: Camera position interpolates toward desired position each frame
- **LookAt**: Camera always looks at character (offset above)
- **Zoom**: Mouse wheel adjusts zoom factor (clamped 0.65–1.7×)

### Lighting & Shadows
- **AmbientLight**: Base illumination (0.2 intensity)
- **HemisphereLight**: Sky/ground fill (0.6 intensity, sky #dbeafe, ground #40352b)
- **DirectionalLight**: Warm sun key light (1.0 intensity, #ffedcc) with PCFSoftShadowMap
- **Shadow Recipients**: Ground, walls, character, coins
- **Shadow Casters**: Walls, character, coins, goal elements
- **Renderer**: sRGB encoding, ACESFilmicToneMapping, exposure 0.9

### Textures
- **Ground**: Procedural staggered flagstone pattern (512×512 canvas, 8× repeat)
- **Walls**: Procedural masonry brick pattern (512×512 canvas, UV-scaled per wall face)
- **Both**: CanvasTexture with RepeatWrapping, anisotropy, sRGB encoding

---

## Design Decisions

### Color Palette (Hex Codes)
```
Background:    #0f172a (Slate 950)
Ground:        Texture-defined (base #1e293b)
Walls:         Texture-defined (base #34393e)
Character:     #3b82f6 (Blue 500) / #2563eb (Blue 600)
Coins:         #fbbf24 (Amber 400)
Goal:          #22c55e (Green 500) / #86efac (Green 300)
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
- **MeshBasicMaterial**: Goal ring (unlit, emissive, always visible)
- **MeshStandardMaterial with emissive**: Coins (glow effect)

---

## Known Issues / Limitations

1. **No physics engine** - Simple AABB collision, no sliding along walls
2. **Fixed maze sizes per difficulty** - Easy (7×7), Normal (11×11), Hard (15×15)
3. **Single level** - No procedural level progression
4. **No mobile touch controls** - Desktop keyboard/mouse only
5. **Camera can clip through walls** at extreme zoom/angles (OrbitControls not used for follow cam)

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
