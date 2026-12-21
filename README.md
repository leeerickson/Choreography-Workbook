# Choreographers Workbook for Windows

A desktop app for dance teachers, choreographers and dancers to build, rehearse, print and share choreography. There's no account or login, and everything is saved on your PC.

## What it does

- **Song library.** Keep many songs, each a project with its own counts, sections, notes, video and formations. Projects can be duplicated or deleted, and sorted by recently opened, A to Z, or your own order (drag the cards).
- **Library backup.** Save the whole library, music and videos included, as one `.dancelib` file and restore it on any PC. Restoring adds songs you don't have and updates older copies. A banner reminds you weekly if songs have changed since your last backup (you can turn it off).
- **Counts and notes.** Beat detection finds the tempo and which beat is 1 of the 8-count, and a new project gets sections suggested from the music (Intro, Verse, Chorus, Bridge…). "Suggest from the music" does this again for any song, and shows the list before changing anything. Correct the beat with tap tempo or ±10 ms nudges. Name your sections and write a note for every 8-count. 6-, 12-, 4- and 16-count phrases also work.
- **Rehearse.** Play at 25, 50, 75, 90 or 100% speed with no pitch change. Loop an 8-count, a section or any range, with a "5, 6, 7, 8" count-off and optional clicks. The current count and note show in large type, next to the live formation.
- **Video.** Add a video of the choreography. It stays locked to the music, so mirroring, slowing down and looping apply to it too.
- **Film yourself.** Point your webcam where you dance and click Record: filming starts with the music and stops when you pause. Watch the run next to the formation (and the choreography video, side by side), in time with the counts, at any speed. Save a run, or the choreography video, as a video with the count, section, 8-count and note drawn on it, at 100, 75, 50 or 25% speed. Runs stay on this computer.
- **Repeat sections.** Pick a section, or a run of sections such as Verse through Chorus, and repeat it 2–10 times or until you stop. You can turn on a count-in before each time.
- **Props.** Add chairs, boxes, benches, tables or anything else, drag them on stage in each formation, and choose who moves each prop (a dancer or the stage crew). The app flags props nobody is moving, movers who end too far from their prop, dancers moving two props at once, and anyone standing on a prop. Prop jobs show on each dancer's cues and in a "who moves what" table on the printout.
- **Formations.** Drag dancers on a numbered stage. Each formation arrives on a count, and the app warns when dancers come within 2 ft of each other or end up off the stage. Each dancer gets their own cue list.
  - **Paths.** See every dancer's path into the formation. Drag the ◆ on a path to curve it (double-click to straighten).
  - **Who moves when.** Everyone together, front row first, back row first, stage right or left first, or one at a time, or set when each dancer starts and arrives. Choose a smooth start and stop or a steady walk.
  - **Facing.** Turn each dancer in 45° steps (front, corners, sides, back). A pointer on each dot shows it, and cues say "facing stage left".
  - **Formation notes.** A note on each formation shows in Rehearse, on the phone and on the printout.
  - **Stage.** Studio, standard, large or gym size, or any size; spike marks every 2–6 ft numbered by 2s, by 1s or in feet; dark, black, grey, wood or white floor, or your own picture.
  - **3D view.** See the stage from the audience. Drag to change your seat; double-click for the centre seat.
  - **Saved classes.** Save a set of dancers as a class ("Jazz Tuesday 4pm") and add it to any number.
- **Print.** Print the count sheet and formation charts, or save them as a PDF (Ctrl+P, Ctrl+Shift+P).
- **Make a video.** Save an MP4 of the formations moving to the music, with the count, the note for each 8-count and the timeline (Share & print tab, or Ctrl+Shift+V). Choose 16:9 landscape or 9:16 portrait, the whole song or some sections, 100/90/75/50/25% speed (the music keeps its pitch), audience, dancer or 3D view, highlight one dancer and their path, and include the choreography video picture-in-picture. Videos are drawn frame by frame, which is usually faster than real time.
- **Share.** Save a `.dance` file (Ctrl+S) and send it like any attachment. The other teacher opens it with Ctrl+O, or by double-clicking it if they used the installer.
- **Updates.** Like the Recital Show Player, the app checks this repository's Releases for a newer build for your computer (20 seconds after it starts, then every 6 hours; never while music plays). A banner offers Download and Install: Install saves your work, closes the app and runs the installer (on a Mac it opens the .dmg; a portable copy shows the new file). Help → Check for updates checks straight away, and the library has an on/off switch.
- **Look.** The desktop app, the phone app and the WordPress player share the Recital Show Player look (`app/theme.css`: its standard dark theme, fonts and spike-tape colours), Lucide icons (`app/icons.js`, built by `build/make-icons.js`) and plugin-style controls such as the speed knob (`app/controls.js`); `npm run sync-core` copies them to `mobile/www/`.
- **Icon.** The app icon is the Recital Show Player icon (navy tile, three spike-tape strips) with four white dots in a formation where the Show Player has its single spotlight dot. Desktop: `build/icon.png` and `build/icon.ico`; phone: `mobile/scripts/make-icons.js` and `make-ios-icons.js`.
- **Startup screen.** When the app starts, a small window shows each step as it opens (starting, loading the interface, opening your library, reading your songs, getting the stage ready, checking for a file to open) with a progress bar, then the main window appears. The phone app shows the same screen while it starts. ([desktop](docs/splash-desktop.png), [phone](docs/splash-phone.png))
- **Undo and redo.** Ctrl+Z and Ctrl+Y (or the buttons by the stage) undo and redo changes to formations, dancers, counts and notes.
- **Formation shapes.** Put everyone into a line, two lines, a V, an inverted V, a diamond, a circle, a wedge or staggered rows in one click; the app keeps everyone at least 2 ft apart. Each dancer takes the spot nearest where they were, so paths cross as little as possible, and "Fewest crossings" reassigns spots in any formation the same way.
- **Mirror view.** Besides audience, dancer and 3D views, see the stage flipped the way dancers see it in a studio mirror.
- **Ghost overlay.** Watch a filmed run side by side with the formation, or laid over the choreography video at a see-through level you choose, to check you're in the same place.
- **Dancers act out the moves in 3D.** When the 8-count notes name moves (for example "Step touch 1-2, Pirouette 3-4, Sauté 5"), the 3D view shows jointed dancers doing those moves on those counts, in time with the music. Every move in the Dance moves list is acted out, including facings ("Face back" turns them to face upstage), quarter and half turns and travelling. A move with no counts follows the one before it; "repeat" does the last move again and "other side" mirrors it; "x2" repeats; "Hold" or "Freeze" holds the pose. Moves flow smoothly into each other, and between moves the dancers keep a light groove on the beat. Moves written in Spanish work too. The moves follow ballet, jazz and tap technique: turned-out legs open from the hip with the knees over the toes in pliés, feet point in tendus, leaps and jumps, relevés rise onto the balls of the feet, pirouettes prepare in fourth and turn in passé with the foot at the knee, and the body always stands on the floor (or kneels, sits or flies in a jump) by itself. The dancers look like people in costume: skin, hair in a bun, a leotard in the dancer's colour, tights and ballet shoes, with shading and a shadow on the floor. Notes with no move names leave the dancers standing. The "Moves in 3D" button at the top left of the 3D view turns this off and on; the choice is remembered on that device and also applies to exported videos.
- **3D options (to try out).** A **3D options** button at the top right of the 3D view (desktop and phone) holds ten try-outs, each its own switch so any can be dropped later: **Mirror** (left and right flipped like the studio mirror) and **From behind**; cameras **Audience**, **Overhead**, **Wings** and **Follow a dancer**; **counts and move names** (the count big in the corner, each dancer's move in gold above their name); **path trails** to the next formation; **spacing warnings** (red rings when dancers are closer than 2 ft, an amber "hidden" tag when someone is hidden behind another from the audience); **stage, curtains and spotlights** (wings, a velvet back curtain, coloured light pools that change colour by section, tape crosses on the centre line); **Slow loop this 8-count** (half speed, looping); and **Save 3D video** (desktop: the video maker set to 3D, using the options you picked; phone: films the section you're in with the counts and music, then opens the share sheet). Moves also blend more smoothly, and arms follow the number's style (rounded for ballet and lyrical, long and straight for jazz, bent and loose for hip-hop). Each dancer can have their own **3D look**: skin tone, hair colour and outfit (leotard and tights, tutu, jazz pants, or hip-hop hoodie and baggy pants; by default the outfit follows the style). Pick a dancer on the Formations tab (desktop) or tap one in Edit (phone). The look is saved on the dancer as `look`, which other apps ignore. The code is in `app/view3d.js`, with the drawing in `render3D` (stagecore.js) and `figure` (motion.js).
- **Choreograph for me.** A button on the count sheet lets the app write the steps: for the whole song, one section, the picked range or one 8-count. It follows the song the way choreographers do: every chorus gets the same steps (the dance mirrors the music's structure), each section shows a short phrase, repeats it on the other side, then varies it with a standard device (backwards, half time, a level change, an added turn or jump), a pre-chorus quickens, the bridge contrasts (slower, lower, rows in canon), the last chorus is the same steps made bigger, and the dance ends in a held final pose. Louder 8-counts (from the waveform) get bigger moves, and the number's Style (jazz, hip-hop, ballet, tap, contemporary, lyrical, musical theatre, ballroom) and a Beginner / Intermediate / Advanced level choose the moves. With "Keep notes I've written" on, your notes stay and a later chorus copies the chorus you wrote. It can also plan a formation for each section with none (V and diamond for choruses, lines for verses, circle or arc for the bridge). Above Beginner not everyone dances the same steps all the time: some 8-counts split the dancers into groups (front and back of the stage, plus a middle group at Advanced with six or more dancers) doing different moves at once, and at Advanced there is call and response (one group dances while the other holds, then they swap). Shared 8-counts stay in unison. These notes read like "Group A (Maya, Ava): … Group B (Lily, Zoe): …", and in the 3D view each dancer does their own group's moves (you can write group notes yourself the same way; "All:" means everyone). Higher levels also change formation more often: Beginner at each section (and halfway through a long one), Intermediate every 3 8-counts, Advanced every 2 with shorter travels. You see everything before anything changes; Try another gives a different dance, and Undo takes it back. **Clear all choreo** next to it removes every 8-count note and every formation after the first (the dancers keep their starting spots); Undo brings it back. On the phone it is at the bottom of the Choreograph for me sheet. Every move it writes is acted out in the 3D view. The phone app has it too: tap Edit, then **Choreograph for me** under the note (with a Style choice, since the phone's style is typed). ([preview](docs/choreograph-preview.png), [3D](docs/choreograph-3d.png)) Ideas from: Ohio State Dance, [catalogue of compositional devices](https://dance.osu.edu/sites/dance.osu.edu/files/research-vjb-catalogue-documents-comp-devices.pdf); Dance Spirit, [How to structure a dance](https://dancespirit.com/how-to-structure-a-dance/); Human Kinetics, [Exploring dance composition](https://us.humankinetics.com/blogs/excerpt/exploring-dance-composition). The rules are in `app/choreo.js`.
- **Dance moves for notes.** A "Dance moves" button next to the count-sheet notes, formation notes and video notes opens a list of common steps by style (counts, basics, turns, jumps and leaps, ballet, jazz, hip-hop, tap, floor work, arms, facing and travel). Tap moves to add them to the note, e.g. "Ball change, pirouette, 5-6". In Spanish, plain words come out in Spanish.
- **Notes and drawings on video.** Pause the choreography video or a filmed run and tap **Draw** on the picture, then draw and type on it ("arms higher here"). The note shows for 3 seconds at that moment on playback, is listed under the video or run, and is drawn into saved videos.
- **Spoken counts.** Hear "5, 6, 7, 8" and every count spoken instead of clicks, in a built-in English or Spanish voice, a woman's or a man's (calm takes recorded with Higgsfield's ElevenLabs voices; `build/make-voice.sh` cuts `build/voice/*.mp3` into counts), or record your own: say 1 to 8 once and the app cuts it into counts. At fast tempos the app uses a faster copy of each word made at the same pitch, so the voice always sounds natural. Hear them at 120 BPM: English [woman](docs/voice-sample-en.mp3), [man](docs/voice-sample-en-man.mp3); Spanish [woman](docs/voice-sample-es.mp3), [man](docs/voice-sample-es-man.mp3).
- **Personal cue sheets.** Print one page per dancer (or one dancer) with each of their spots on a small stage, where they face, when they move and their prop jobs. On the phone, "My cue sheet" shows the same list and can share it as text.
- **Publish to WordPress.** In Share & print, sign in to your WordPress site once (with an Application Password, stored encrypted on this PC) and publish a number as a page with the Dance Player on it. Publishing again updates the same page.
- **Español.** Choose English or Español in the library. All the interface text, menus and spoken counts switch; your own titles, names and notes stay as you wrote them.
- **Sync by file.** Every number keeps a permanent ID. When a `.dance` file of a number you already have comes back (from a phone or another teacher), opening it updates your copy instead of adding a second one. If it was changed in both places since they last matched, the app asks: replace yours, or keep both. This works without accounts or the internet, and doesn't depend on the devices' clocks agreeing.

## The `.dance` file

A `.dance` file is a zip:

```
project.json        counts, sections, notes, dancers, formations, props, stage, format version
media/audio.<ext>   only when "Everything, including music and video" is chosen
media/video.<ext>   same
```

If the music is left out, the recipient adds their own copy and the app checks that its length matches.

Newer fields (stage size, curved paths, staggered timing, facing, formation notes) are optional, so older copies of the apps still open new files; they show straight paths and everyone moving together.

## Running and building

You need Node.js 22. Run each command from the project folder.

```bash
npm install
```

```bash
npm start
```

Build the Windows app on a Windows PC (this gives you an installer and a portable `.exe` in `dist/`):

```bash
npm run dist
```

Build it on Linux. The installer can't be built here because it needs Wine, so this gives you a portable `.exe` and a `.zip`:

```bash
npm run dist:portable
```

To run the automated test, which uses Playwright (on Linux, put `xvfb-run` in front):

```bash
npm test
```

The GitHub workflow in `.github/workflows/windows-build.yml` builds the installer on a Windows runner. Start it from the Actions tab, or push a tag such as `v0.1.0`.

## Where things live

| File | What it is |
| --- | --- |
| `main.js` | Window, menus, file dialogs, printing, reading and writing `.dance` files |
| `preload.js` | The small, fixed set of functions the page can call |
| `app/index.html` | The whole interface: library, rehearse, counts and notes, formations, share and print |
| `app/songcore.js` | Beat, count 1 and section finding, and matching numbers when files come back (sync by file). Shared with the phone app like `stagecore.js` |
| `app/voice.js`, `app/voice-data.js` | Spoken counts. `voice-data.js` is made by `build/make-voice.sh` (espeak-ng) |
| `app/splash.js`, `app/splash.html` | The startup screen. `main.js` opens `splash.html` in its own window and the page reports each step as it starts; the phone app shows `splash.js` over the page |
| `app/moves.js` | The dance-move lists and picker for notes |
| `app/motion.js` | Reads moves and counts from notes and poses the 3D dancers |
| `app/marks.js` | Drawing and typing notes on filmed runs |
| `app/i18n.js`, `app/i18n-es.js` | Languages: swaps interface text for Spanish as it appears. `node build/i18n-extract.js` lists strings to translate; in the app, `SI18N.missing()` lists any on screen that have no translation yet |
| `app/stagecore.js` | Stage maths and drawing shared with the phone player: stage size, paths, timing, facing, 3D view. Edit it here, then run `npm run sync-core` to copy it to `mobile/www/` |
| `app/fonts/` | Bundled fonts (SIL Open Font License), so the app works offline |
| `build/` | Icon and the script that stamps the icon and version details into the `.exe` |

Projects are stored in the app's own folder (`%APPDATA%\Choreography Workbook`, the folder name from before the app was renamed). To move to a new PC, use **Back up library** and then **Restore a backup** on the new one.

## Not done yet

- **Code signing.** The Windows build signs the app and both downloads automatically once you add a signing certificate as GitHub secrets: see [docs/WINDOWS-SIGNING.md](docs/WINDOWS-SIGNING.md). Until then Windows SmartScreen shows "Windows protected your PC" the first time someone runs the app; they click "More info", then "Run anyway".

## Android player (`mobile/`)

**Workbook Player** is the phone and tablet app (Android and iPhone). It opens `.dance` files and plays them, and it can edit and create numbers too:

- big count, section and 8-count, plus the note for each 8-count and the next one
- speed (25–100% without pitch change), count-off, loop this 8-count, and repeat sections a set number of times with a count-in
- the live formation with props, in audience, dancer or 3D view, on the stage size and floor from the file; "Follow" a dancer for their spot, which way they face, when they start moving, their path to the next spot and their prop jobs, or follow the stage crew
- formation notes from the teacher
- **Film yourself:** prop up the phone, tap Record, and the front camera films your run while the music plays (video only, no microphone; choose the front camera to see yourself, mirrored, or the back camera for a better picture when someone else holds the phone). Then tap Watch to see your run next to the formation or the teacher's video, in time with the counts and at any speed. The last 10 runs per song stay on the phone
- **Save a video with counts:** save a filmed run, or the teacher's video (the part chosen under Repeat), as a video with the count, section, 8-count and note drawn on it and the music underneath, at 100, 75, 50 or 25% speed (the music keeps its pitch). It's made in real time, so a 1-minute run at 50% takes 2 minutes. Then the share sheet saves it to Photos or Files, or sends it
- **Edit on the phone or tablet:** tap **Edit**. A toolbar along the bottom opens panels for the song (title, tempo, tap tempo, count 1, counting, sections, suggested sections), formations (when they land, travel, who moves when, notes, spacing check), the selected dancer (name, colour, facing, timing, path), dancers and saved classes, props and who moves them, the stage, and sending the file.
  - On the stage: tap a dancer, then tap where they go, or drag them; on a touch screen the dot rides just above your finger. Drag the ◆ on a path to curve it. Pinch to zoom and drag the floor to pan. Undo and Redo cover every change.
  - Tap the note box to write the note for the 8-count you're on.
  - **New number from a song** in the list starts from music on the phone: the beat, count 1 and sections are found for you.
  - **Send** saves a `.dance` file (with or without the music and video) through the share sheet. Files that come back update the number in place (sync by file, as on the desktop).
  - On tablets (880 px and wider) the player uses two columns.
- **New in 0.7:** mirror view, formation shapes and "Fewest crossings" in the editor, the ghost overlay for filmed runs, notes drawn on runs, spoken counts (English, Spanish or your own voice), "My cue sheet" for each dancer, and Español (in the list of numbers)
- **Updates (Android):** the app checks this repository's releases for a newer APK 15 seconds after it starts and every 6 hours, and offers it in a banner; Download opens it, and opening the downloaded file installs it over the old one, keeping your numbers. "Check for new versions" in the list turns it off. (The iPhone app will get its updates from Apple once it's on TestFlight or the App Store.)
- **Updates (WordPress):** new versions of the Dance Player plugin appear under Dashboard → Updates and Plugins with "Update now", and WordPress's auto-updates work, straight from this repository's releases.
- speeds down to 25% for slow motion
- the video, if the file includes it, locked to the music, with mirror
- if the file came without music, add your own copy of the song
- the screen stays on while a song is open, and numbers you open are kept on the phone

It's the web page in `mobile/www/` wrapped with Capacitor. To build the APK, run the **Android build** workflow from the Actions tab. It publishes a release with the APK to install. To build it yourself you need Android Studio or the Android SDK, plus Java 17. Run each command from the `mobile/` folder.

```bash
npm ci
```

```bash
npm run sync
```

```bash
cd android && ./gradlew assembleDebug
```

To test the player and the editor in a phone-sized browser (uses Playwright):

```bash
node test/player-test.js path/to/file.dance
```

```bash
node test/editor-test.js
```

Test builds are signed with `android/app/test-signing.keystore`, which is kept in the repository so each build installs over the last one. Before publishing to the Play Store, create a private release key and keep it out of the repository.

## WordPress plugin (`wordpress-plugin/`)

**Dance Player** shows a `.dance` file on a WordPress page, using the same player as the phone apps (`mobile/www`). Add the **Dance Player** block, or the shortcode `[dance_player file="<Media Library ID or URL>"]`. Use `open="no"` to hide the Open button, or leave out `file` so visitors open their own files. The plugin also allows `.dance` uploads to the Media Library.

To build the zip in `dist/`:

```bash
node wordpress-plugin/build.js
```

To test it against a stand-in page (uses PHP and Playwright):

```bash
node wordpress-plugin/test/plugin-test.js
```

The **WordPress plugin** workflow builds the zip, starts a real WordPress site in Docker, uploads the test file, creates pages with the shortcode and the block, tests them in a browser, and publishes a release.
