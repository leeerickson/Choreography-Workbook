=== Dance Player ===
Contributors: choreographyworkbook
Tags: dance, choreography, formations, music, rehearsal
Requires at least: 5.8
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 0.12.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Play Choreographers Workbook .dance files on your site: counts, notes, formations, props and music together, like the Workbook Player app.

== Description ==

Dance Player shows a number made in Choreographers Workbook on any page or post. Visitors get the same player as the Workbook Player phone app:

* the big count, section and 8-count, with the note for each 8-count and the next one
* speed (50–100% without changing the pitch), count-off, loop an 8-count, and repeat sections with a count-in
* the live formation with props, in audience or dancer view; follow one dancer to see their spot, where they go next and their prop jobs
* the choreography video, if the file includes it, in time with the music
* a 3D view from the audience, curved paths, staggered timing and which way each dancer faces
* film yourself with the camera and watch your run next to the formation (needs https)

Everything runs in the visitor's browser. Files visitors open themselves are never uploaded.

== Using it ==

1. Upload a .dance file to the Media Library (this plugin allows .dance uploads).
2. Add the **Dance Player** block and choose the file. Or use the shortcode:

`[dance_player file="123"]` (Media Library ID) or `[dance_player file="https://example.com/wp-content/uploads/spotlight.dance"]`

Options: `open="no"` hides the "Open a .dance file" button, `width="480"` sets the player's maximum width in pixels.

`[dance_player]` with no file lets visitors open .dance files from their own device.

To include the music, save the share file in Choreographers Workbook with "Everything, including music and video". Only post music and video you have the right to share.

== Changelog ==

= 0.12.0 =
* New look to match Recital Show Player: dark booth background, flat panels, indigo accent and the spike-tape colours.

= 0.11.0 =
* Every move in the Dance moves list is acted out in 3D, including facings ("Face back"), quarter and half turns, travelling, "repeat" and "other side".
* Smoother 3D dancing: moves flow into each other, and dancers keep a light groove between moves.

= 0.10.1 =
* A "Moves in 3D" button on the 3D view turns the acting out of moves on and off.

= 0.10.0 =
* The 3D view acts out the moves named in the 8-count notes: "Pirouette 5-6" makes the dancers turn on 5 and 6.

= 0.9.0 =
* Matches the apps, which can now add common dance moves (turns, jumps, ballet, jazz, hip-hop, tap, arms, facings, counts) to notes in a tap.

= 0.8.2 =
* Matches the apps: a Draw button on the video lets you draw and type notes on the teacher's video or a filmed run.

= 0.8.1 =
* The play button and timeline stay pinned to the bottom of the screen on phones, so they are never cut off.

= 0.8.0 =
* Matches the apps, which now show a startup screen with progress. On a web page the player opens straight away as before.

= 0.7.2 =
* Maintenance release to match the apps (calmer, natural counting voices).

= 0.7.1 =
* Maintenance release to match the apps (new counting voices in the phone and desktop apps).

= 0.7.0 =
* Spanish: the player switches to Spanish for visitors whose browser is set to Spanish.
* Mirror view: see the stage the way dancers see it in a studio mirror.
* The desktop Choreographers Workbook can now publish a number straight to a page on your site.

= 0.6.0 =
* Updates: new versions show up in WordPress under Dashboard > Updates and Plugins, with "Update now" and auto-updates.
* Icons and plugin-style controls: a speed knob, switches and icon buttons.

= 0.5.1 =
* Film yourself: choose the front or back camera.

= 0.5.0 =
* The Streaming Idiot plugin look: dark navy and plum, glass panels, gold accents and pill switches.

= 0.4.0 =
* The player now includes the phone app's editor (Edit button). Visitors' changes stay in their own browser; use ?open=0 to hide "Open" and "New number".

= 0.3.0 =
* Save a video with the counts drawn on it, at 100, 75, 50 or 25% speed: your filmed run, or the file's video.
* 25% (slow motion) speed.

= 0.2.0 =
* The stage size, spike marks and floor from the file; curved paths and staggered timing; which way each dancer faces; formation notes.
* 3D view from the audience (swipe sideways to change seat).
* Film yourself: record a run with the front camera and watch it next to the formation or the teacher's video, in time with the counts.

= 0.1.0 =
* First version.
