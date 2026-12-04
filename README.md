# The Last Lamplighter

**[▶ Play in your browser](https://breezywow.github.io/lamplighter/)** · [Русская версия](README.ru.md)

A 2D souls-like inspired by Hollow Knight, with an art style of its own. You are the last lamplighter, and you must rekindle the Great Lantern. Two chapters of five levels each lie ahead, and each one ends with a great foe.

All graphics, animation, lighting, music and sound effects are generated in code. There are no image or audio files, and the game runs in any modern browser.

> The in-game text is currently in Russian. Menu names below are given in English with the original Russian label in parentheses.

## How to run

- **Online:** open [breezywow.github.io/lamplighter](https://breezywow.github.io/lamplighter/).
- **Single file:** double-click `dist/lamplighter.html`.
- **From source:** open `index.html`. No build step is needed; scripts are loaded directly.
- After editing the sources, rebuild the single file with `node tools/build.mjs`.

Progress is saved in the browser: at lanterns, when moving between levels and after defeating bosses.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | ← → | left stick, D-pad |
| Jump (hold for higher; press again in the air for a double jump) | Z | A |
| Attack (↑ + X attacks upward, ↓ + X in the air is a pogo strike) | X | X |
| Dash with invulnerability | C | B, RB, RT |
| Spell (↑ + V casts a pillar of light) | V | Y |
| Healing flask | B | LB, LT |
| Interact (lantern, chest, merchant, exit) | ↑ | up |
| Drop through a platform | ↓ + Z | down + A |
| Equipment | I, Tab | Back |
| Pause | Esc | Start |
| Menu: select / back | Z / X | A / B |

Your left hand rests on Z X C V B and your right hand on the arrow keys. Every action can be rebound in the Controls menu («Управление») on the title screen or in the pause menu. Each action has a primary and a secondary key, the layout is saved in the browser, and the hints on in-game signs show your own keys. The secondary keys work too: WASD, Space, J, Shift, Q, E and the mouse.

Keys are bound to physical buttons, so they work with any keyboard layout. On touch screens, on-screen controls appear.

## What's in the game

- **Two chapters of five levels each.**
  - Chapter I, Twilight Grove: Mist Edge, Root Paths, Fungal Vaults, Flooded Thicket, Heart of the Grove.
  - Chapter II, Ashen Citadel: Ashen Gate, Forge of the Faded, Bridge of Sighs, Crimson Halls, Throne of Ash.
- **Two multi-phase bosses.**
  - The Root Warden: shockwave leaps, charges, roots bursting from the ground, claw swipes; a rain of thorns in the second phase.
  - The Ash King: attack combos, fire waves, a teleport into a plunging strike, a ring of embers; a trail of fire and pillars of flame in the second and third phases.
- **12 weapons** with different speed, reach and properties: critical hits, shield piercing, bleeding, frost, lifesteal, burning, shockwaves, chain lightning and doubled soul gain.
- **9 armor sets.** They change the hero's look and grant bonuses: regeneration, thorns, fire resistance, extra invulnerability, faster dashes.
- **12 enemy types,** each with its own behavior: shield bearers block attacks from the front, archers take aim, priests teleport, beetles explode, golems pound the ground.
- **Souls-like mechanics.**
  - Lanterns are checkpoints, and resting at one respawns enemies.
  - Sparks are both currency and experience. Spend them on vitality, stamina and strength.
  - When you die, your sparks stay behind in a shade where you fell, and you can win them back.
  - Healing flasks, stamina, Moira the merchant and chests.
  - New Game+ unlocks after the ending.
- **WebGL post-processing:** bloom, chromatic aberration, vignette, film grain, per-level color grading, a red flash on taking damage and desaturation on death.
- **Dynamic lighting,** four-layer parallax backgrounds, fog, light shafts, ambient particles (fireflies, spores, rain, ash, embers), and grass that sways and bends under the hero.
- **Generative music** for each chapter and both bosses, plus procedural sounds for hits, dashes, spells and roars.

## Story and ending

Long ago, dawn did not rise on its own. Every morning the Order of Lamplighters lit it in the Great Lantern, and the light flowed through the roots of the Grove to every corner of the land. When the flame began to fade, the Dawn King feared it would die out forever and locked it inside his crown. The world sank into twilight, the Root Warden went mad in the dark, and the Citadel burned in the stolen fire. One by one the lamplighters set out for the throne and faded on the way, leaving their lanterns behind. These are the very checkpoints the hero returns to.

After defeating the Ash King, light the Great Lantern to start the final cutscene, The Wick's Path («Путь фитиля»). It lasts about a minute and a half and runs on the game engine. The jump key advances the scenes, and pressing Esc twice skips the ending. You can watch the ending again from the congratulations screen.

If you have already started New Game+, the title screen offers Return to the Throne of Ash («Вернуться к Трону Пепла»). It takes you to the lantern in front of the throne room with all your equipment and upgrades. The King is already defeated; all that is left is to light the Great Lantern.

## Level select

After defeating the Ash King (or after starting New Game+), the Level Select menu («Выбор уровня») unlocks all 10 levels from the title screen, the pause menu and the congratulations screen. Before that, it only lists the levels you have already visited. Weapons, armor and upgrades are kept.

- **Regular level:** Play («Играть»).
- **Heart of the Grove:** Fight: Warden («Бой: Хранитель») to face the boss again, or No boss («Без босса») to move on.
- **Throne of Ash:** Fight: King («Бой: Король») to face the boss again, or To the ending («К финалу») to go straight to the Great Lantern and the final cutscene.

The version number is shown at the bottom of the title screen. If Level Select is missing, reload the page without cache (Ctrl+F5).

## Project structure

```
index.html          game page
src/util.js         math, noise, colors
src/data.js         weapons, armor, enemies, level themes
src/physics.js      tilemap collisions
src/input.js        keyboard, mouse, gamepad, touch
src/audio.js        sound effects and generative music (WebAudio)
src/post.js         post-processing (WebGL)
src/particles.js    particles
src/gfx.js          backgrounds, textures, weapons, icons
src/levels.js       10 levels (map builder)
src/world.js        level world: rock outlines, decor, liquids
src/player.js       hero: controls, combat, animation
src/enemies.js      12 enemy types
src/projectiles.js  projectiles
src/bosses.js       two bosses
src/objects.js      lanterns, chests, merchant, exit, sparks, shade
src/cinema.js       final cutscene
src/ui.js           menus, HUD, inventory, shop, ending
src/game.js         game loop, camera, lighting, rendering, saves
tools/build.mjs     build into a single HTML file
tools/validate.mjs  level validation
```

## Level validation

```
node tools/validate.mjs
```

The validator simulates jumps, double jumps and dashes using the hero's actual physics. It checks that every level's exit, chests, lanterns, merchants and boss arenas are reachable. It takes per-chapter abilities into account: there is no double jump in Chapter I.

## License

[MIT](LICENSE)
