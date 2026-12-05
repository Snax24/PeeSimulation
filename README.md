# Pee Simulation

**Developer: Atanu**

A stick-figure aiming game: time the stream with **GO!** / **STOP!** and fill the target
(toilet, bush, bucket, campfire, cactus, snowman, cup…) before your bladder or your
patience runs out. 30 levels across bathroom, park, night cliffs, beach, office, forest,
desert, snow, city rooftops and the Moon — with wind, moving targets, walls and low gravity.

## Build the APK

### Option A — Android Studio (easiest, on a PC/Mac)
1. Install Android Studio (free).
2. **File > Open** → choose this `PeeSimulation` folder. Let Gradle sync finish.
3. **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.
4. The APK appears in `app/build/outputs/apk/debug/app-debug.apk` — copy it to your phone and install
   (allow "Install unknown apps" when Android asks).

### Option B — GitHub (no PC software needed)
1. Create a new GitHub repository and upload everything in this folder (including the hidden `.github` folder).
2. Open the **Actions** tab — the "Build APK" workflow runs automatically.
3. When it finishes (about 3–5 minutes), open the repository's **Releases** page and download `PeeSimulation.apk` directly to your phone. (It's also in the Actions run as **PeeSimulation-apk**.)

## Files
All files sit in one folder so they can be uploaded to GitHub in one drag. `settings.gradle` copies them into the
Android project layout (`app/src/main/...`) at the start of every build.

- `app/src/main/assets/www/` — the game (HTML5 canvas): `game.js` (graphics, UI, sound), `core.js` (levels + physics), `head.png` (character head)
- `app/src/main/java/.../MainActivity.java` — full-screen WebView wrapper
- `app/src/main/res/mipmap-*/ic_launcher.png` — app icon

## Editing levels
Levels are in `core.js` → `LEVELS`. Each level picks a scene (`th`), ground pieces (`g`),
the character pose (`stand`, `lean`, `bridge`, `squat`), a target, and optional `wind`,
`grav`, moving target (`move`) and obstacles (`ob`). The game works out the aim and the goal
automatically so every level stays winnable.
