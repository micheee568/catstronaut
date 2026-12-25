# Catstronaut

[![Catstronaut Demo Video](https://img.youtube.com/vi/HyzKxAcfqYA/maxresdefault.jpg)](https://youtu.be/HyzKxAcfqYA)

**[Watch the demo on YouTube](https://youtu.be/HyzKxAcfqYA)**

Catstronaut is a Doodle Jump-inspired game. It features Lab Cat as the main character as she bounces upwards through five different biomes (The Lab, The Sky, Sunset, The Storm, and Space). The user can steer Lab Cat either with left/right arrows or a/d keys. Additionally, there are many different sliders on the right that changes features (e.g., gravity pull, jump speed of Lab Cat (how high up/down she can jump), move speed of Lab Cat (how fast left/right she can move), sparkle rate, debris count, chances of rocket appearance, rocket speed, max capacity of yarn ink, yarn ink recharge (how fast the ink recharges)). The last two features allow the user to drag their mouse to draw a strand of yarn as a safety platform to bounce on. 

This game was made for the Creative 1 assignment as part of Cornell's CS4620 course, Introduction to Computer Graphics. It is written in TypeScript with React, Three.js, and AniGraph, the course's graphics engine.

## Getting Started

You need [Git](https://git-scm.com/), [Node.js](https://nodejs.org/), and [Yarn 1.x](https://classic.yarnpkg.com/en/docs/install) (`npm install --global yarn`).

```bash
git clone https://github.com/micheee568/catstronaut.git
cd catstronaut
yarn install
yarn start
```

Then open <http://localhost:3000> if it doesn't open by itself. The first start can take a little while to compile. Press `Ctrl+C` in the terminal to stop the server.

## How to play

Lab Cat bounces by herself when she lands on something. Steer her onto the next platform, and don't fall off the bottom of the screen.

| Input | Action |
| --- | --- |
| `←` / `→` or `A` / `D` | Move left or right |
| Drag the mouse | Draw a strand of yarn to bounce on |
| `R` or `Space` | Restart |
| `?` or `H` | Open the help screen, which pauses the game |

If the keys don't respond, click the game once to focus it.

- **Screen edges:** leaving one side of the screen brings Lab Cat back on the other.
- **Score:** your score is the greatest height you reach. Your best score is kept until you reload the page.
- **Yarn:** a strand gives one bounce and then snaps. Drawing uses up the yarn meter, which refills over time.
- **Rocket:** touch one to fly upward for 2.5 seconds.

### Platforms

| Color | Behavior |
| --- | --- |
| Green | A normal bounce |
| Blue | Slides from side to side |
| Brown | Breaks when landed on and gives no bounce |

### Biomes

The background changes as you climb.

| Biome | Starts at height |
| --- | --- |
| The Lab | 0 |
| The Sky | 30 |
| Sunset | 70 |
| The Storm | 120 |
| Space | 180 |

### Tuning the simulation

The control panel has sliders that change the game while it runs:

| Sliders | What they change |
| --- | --- |
| `Gravity`, `JumpSpeed`, `MoveSpeed` | Lab Cat's movement |
| `RocketChance`, `RocketSpeed` | How often rockets appear and how fast they fly |
| `YarnMaxInk`, `YarnInkRecharge` | How much yarn you can draw and how quickly it refills |
| `SparkleRate`, `DebrisCount` | The amount of particle effects |

## How it works

The game is an AniGraph scene in [`src/Scenes/Catstronaut/`](./src/Scenes/Catstronaut/). Models hold the state and behavior, views draw them, and the scene controller passes keyboard and mouse input to the scene model.

- **Game rules:** [`CatstronautSceneModel.tsx`](./src/Scenes/Catstronaut/CatstronautSceneModel.tsx) handles everything that involves several objects, such as landing, the camera, scoring, and game over.
- **Endless platforms:** [`PlatformFieldModel.ts`](./src/Scenes/Catstronaut/nodes/PlatformFieldModel.ts) reuses 16 platforms, moving each one back to the top after it falls off the screen. It uses the current gravity, jump, and move settings to place new platforms within reach.
- **Platform and powerup types:** [`PlatformBehaviors.ts`](./src/Scenes/Catstronaut/nodes/PlatformBehaviors.ts) and [`PowerupBehaviors.ts`](./src/Scenes/Catstronaut/nodes/PowerupBehaviors.ts) define each type as a small class. To add one, write a new behavior and list it in `PlatformFieldModel.ts`.
- **Particles:** [`EffectsParticleSystemModel.ts`](./src/Scenes/Catstronaut/nodes/EffectsParticleSystemModel.ts) draws sparkles, rocket exhaust, and debris from one shared pool of 600 particles.
- **Yarn:** [`YarnStrandModel.ts`](./src/Scenes/Catstronaut/nodes/YarnStrandModel.ts) turns the mouse path into a line and finds the line's height under Lab Cat to detect a bounce.
- **Sky:** [`SkyBackdropModel.ts`](./src/Scenes/Catstronaut/nodes/SkyBackdropModel.ts) is a triangle mesh whose vertex colors blend between the biomes in [`Biomes.ts`](./src/Scenes/Catstronaut/nodes/Biomes.ts).

## Other commands

| Command | What it does |
| --- | --- |
| `yarn build` | Creates a production build in `build/` |
| `yarn test` | Runs the tests in watch mode |
| `yarn clean` | Clears the build cache; try this if the dev server shows outdated code |

## Contents:
- [./public](./public/): Assets loaded at runtime: images, SVGs, sounds, models, and shaders.
- [./src](./src/README.md): Source code: the Catstronaut game, the AniGraph engine, the example scenes, and `MainApp.tsx`, which picks the scene that runs.
- [./AGENTS.md](./AGENTS.md): Code and documentation conventions for this repo.
- [./Forking.md](./Forking.md): The course's guide to forking an assignment repo and keeping the fork in sync.
- [./craco.config.js](./craco.config.js): Build configuration on top of Create React App.
- [./package.json](./package.json): Dependencies and the `yarn` commands.
- [./tsconfig.json](./tsconfig.json): TypeScript configuration.

## Credits

- **Game:** Michelle Yang and Michelle Mercer.
- **AniGraph engine, example scenes, and starter code:** the CS4620 course staff at Cornell University. See the [assignment page](https://www.cs.cornell.edu/courses/cs4620/2026fa/assignments/docs/category/creative-1/).
- **Inspiration:** *Doodle Jump* by Lima Sky. This is a student project and is not affiliated with Lima Sky.
