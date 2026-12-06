# Neon Rumble

Neon Rumble is a phone-first arcade fighter with eight original anime-inspired fighters. Play a four-fighter free-for-all against three CPU opponents or host four human players over local Wi-Fi. Fighters start each round with 520 health. The last fighter standing wins the round. At time-up, the remaining fighter with the most health wins. An exact tie draws the round. Win two rounds or lead after three to take the match.

## Play on four phones

Connect all four phones to the same Wi-Fi. Each player plays in their phone browser with a thumb joystick on the left and attack buttons on the right. When prompted before a match, turn your phone sideways. If a fighter still in the round turns their phone upright, the round pauses until they turn it sideways again.

1. Start the game server on an Android phone or another device on the Wi-Fi network.
2. On the first phone, select **Wi-Fi Multiplayer**, then **Host a match**. The other three players scan the same QR code or open the displayed address and enter the room code.
3. Choose a fighter and tap **Lock fighter** on each phone. The lobby shows who's joined and who's ready. The first round starts when all four are ready.

Use **Arena** at fighter selection to choose **Midnight Market**, **Lantern Courtyard**, or **Amber Oasis**. In Wi-Fi play, the room host's selection applies to all players and carries into rematches.

A knocked-out player spectates until the next round. If someone leaves, the remaining players finish the match. Everyone can ready up for a rematch, or choose **Invite replacements** if the room has vacancies.

### Host on Android

Transfer `NeonRumble-Phone.zip` to the Android phone’s Downloads folder. Install [Termux](https://github.com/termux/termux-app#installation), open it, and run the commands below. The first command requests access to Downloads.

```sh
termux-setup-storage
pkg install nodejs-lts npm unzip
unzip -o ~/storage/downloads/NeonRumble-Phone.zip -d ~/NeonRumble
cd ~/NeonRumble
npm ci
npm start
```

Leave Termux running. On that same phone, open [the game in your browser](http://127.0.0.1:3000/) and host a match. If the room requests the host’s Wi-Fi IP, enter the address shown under the connected network in Android’s Wi-Fi settings. The other three phones can use Android or iPhone browsers. A group playing entirely on iPhones uses a separate device on the same Wi-Fi to run the server.

### Host from a computer

With Node.js 20 or later installed, run these commands in the project folder.

```powershell
npm ci
npm start
```

Open the Wi-Fi address printed in the terminal on all four phones. Leave the terminal running while you play. The first install downloads the server dependency. Once installed, play only needs the local Wi-Fi network.

If the address fails to load on another device, check that Windows Firewall allows Node.js on the host’s private network and that the Wi-Fi allows devices to reach one another. Guest Wi-Fi may isolate devices. To use a different port, run `$env:PORT = 3001` in PowerShell before `npm start`.

## Moves and combos

| Move | Touch | Keyboard |
| --- | --- | --- |
| Walk / jump / crouch | Joystick | `A` `D` `W` `S` or arrow keys |
| Jab / kick | **Jab** / **Kick** | `J` / `K` |
| Sweep | Down + **Kick** | `S` + `K` |
| Dive kick | Jump, then **Kick** | `W`, then `K` |
| Rising strike | **Rise** or Down + **Jab** | `U` or `S` + `J` |
| Rush strike | **Rush** | `H` |
| Stand / crouch guard | **Guard** / Down + **Guard** | `L` / `S` + `L` |
| Signature Art | **Art** with a full meter | `I` with a full meter |
| Technique | **Tech** with a full gold meter | `O` with a full gold meter |
| Lock or unlock an opponent | Tap an opponent's portrait | `1`–`4` |

Fighters face the closest opponent by default. Tap the locked portrait again to return to automatic aiming. Try **Jab → Rush → Rise → Art** by tapping the next button as each hit lands. Crouch and guard against sweeps. Stand and guard against dive kicks. The gold Technique meter charges through hits and blocks. A hit can interrupt the wind-up. Once the wind-up completes, the arena pauses and every strike lands for full damage on the chosen opponent. In solo play, use **Pause** or press `Esc` to pause.

| Fighter | Style | Signature Art | Technique |
| --- | --- | --- | --- |
| Ember | Balanced | Crimson Comet projectile | Crimson Trislice, three sword strikes |
| Volt | Zoner | Bolt Cannon projectile | Afterimage Rush, a two-hit lightning dash |
| Kestrel | Rushdown | Tempest Step dash | Violet Smite, a column of light aimed at the opponent’s position |
| Sol | Brawler | Solar Breaker dash | Solar Ground Pound, a low shockwave |
| Nyx | Counterfighter | Glacier Ring burst | Frost Nova, an ice burst that briefly slows movement |
| Onyx | Powerhouse | Jade Quake burst | Jade Hammer Smash, a heavy overhead hammer strike |
| Samir | Brawler | Amber Gale, a sand shockwave | Dune Labyrinth, an eight-point sand vortex |
| Layla | Zoner | Silver Crescent projectile | Moonlit Arabesque, two crescents woven through a geometric lattice |

## Credits

The built-in ImageGen tool created the two expansion arenas in `public/assets/stages` and the portraits and sprite frames for Samir and Layla in `public/assets/fighters`, `public/assets/combat`, and `public/assets/techniques`.

<details>
<summary>Lantern Courtyard prompt</summary>

> A wide 2.37:1 background for Lantern Courtyard, an original side-view arcade fighting game arena. A restored Levantine stone courtyard at indigo blue hour, warm brass lanterns hung within limestone arches left and right, patterned mosaic trim, carved wood lattice balconies, a deep blue moonlit sky and distant rooftops through the open center arch. The bottom 28 percent must be a continuous empty flat charcoal and ochre stone terrace across the entire width, in shallow perspective, aligned horizontally for a line of four playable sprites. No front obstacles or people, no text, no HUD. Rich amber lighting, jade mosaic accents, dusk blue shadows. High-detail painted 2D arcade environment with lightly textured pixel-art finish, distinct layered composition. Background lighter at sides, clear middle silhouette space. Landscape panorama.

</details>

<details>
<summary>Amber Oasis prompt</summary>

> A wide 2.37:1 background for Amber Oasis, an original side-view arcade fighting game arena. A date-palm oasis in the Arabian desert at sunset, turquoise pool behind the play area, wind-shaped copper dunes and layered sandstone cliffs in the distance, left side weathered adobe caravan inn with an arched gate, right side wind-tugged woven awnings and a few copper lanterns. Radiant terracotta and muted amber sky above, teal and plum shadows. The bottom 28 percent must be a continuous empty flat deep-umber packed-sand terrace across the entire width, in shallow perspective, aligned horizontally for a line of four playable sprites. Water and palm trunks stay BEHIND this foreground lane. No front obstacles, no people, no text, no HUD. High-detail painted 2D arcade environment, lightly textured pixel-art finish. Distinct silhouette space and layered composition. Landscape panorama.

</details>

<details>
<summary>Samir’s combat sheet prompt</summary>

> Create a professional transparent-background game sprite sheet, EXACTLY 4 columns by 4 rows, landscape game sprites arranged in a square image with 16 separated evenly spaced square cells. In every cell a complete full-body side-view game fighter, facing right. Same adult anatomy, highly polished hand-inked anime cel-shaded arcade styling, normal head size, costume consistent, ample transparent margins per cell. No captions, guides, weapons, effects, background, or cast shadow. Use genuine transparency. Row 1 in order: compact fighting guard standing, walking forward, straight punch extended right, side kick extended right. Row 2: deep crouch guard, uppercut with raised fist, knees-tucked airborne jump, rocked back by a hit. Row 3: forward low rush, two hands extending forward to cast, victory with raised fist, downed character lying on their side. Row 4 in order: four successive distinct action poses for the signature power. Character: Samir, adult Arab male, olive-brown skin, trimmed beard, dark wavy hair under a lightweight sand-colored wrapped headscarf with short tail. Modest practical costume covering chest, neck, arms and legs. Long-sleeved dark rust tunic, sand-colored sleeveless overcoat split for movement, loose charcoal trousers, muted amber sash, worn brown boots. Angular copper embroidery at hems, subtle eight-point rosette on sash clasp. Warm amber tones. Row 4 action: ground with deep two-handed gathering stance, turn one shoulder with palms crossing near waist, finish outward forward sweeping palms and deeply planted legs, lower palms and recover to fighting stance. Each palm barrier movement implies a rotating sand glyph but do not draw the glyph.

</details>

<details>
<summary>Layla’s combat sheet prompt</summary>

> Create a professional transparent-background game sprite sheet, EXACTLY 4 columns by 4 rows, landscape game sprites arranged in a square image with 16 separated evenly spaced square cells. In every cell a complete full-body side-view game fighter, facing right. Same adult anatomy, highly polished hand-inked anime cel-shaded arcade styling, normal head size, costume consistent, ample transparent margins per cell. No captions, guides, weapons, effects, background, or cast shadow. Use genuine transparency. Row 1 in order: compact fighting guard standing, walking forward, straight punch extended right, side kick extended right. Row 2: deep crouch guard, uppercut with raised fist, knees-tucked airborne jump, rocked back by a hit. Row 3: forward low rush, two hands extending forward to cast, victory with raised fist, downed character lying on their side. Row 4 in order: four successive distinct action poses for the signature power. Character: Layla, adult Arab woman with warm olive-brown skin and expressive brown eyes, in a securely wrapped dark teal hijab covering all hair and neck, face fully visible. Modest practical costume covering chest, arms and legs. Long-sleeved loose deep-indigo tunic with knee-length split teal overskirt above roomy dark trousers, silver geometric embroidery, flat teal boots, long cuffs. Wrap remains securely on in every pose, zero exposed skin except face and hands. Teal, indigo, silver tones. Row 4 action: gather two hands near chest, circle one open palm above forehead, thrust upward and forward with both hands presenting a crescent of energy, return to guard. Do not draw the energy.

</details>

<details>
<summary>Roster portraits prompt</summary>

> Wide 2:1 diptych of two independent square head-and-shoulders game portraits side by side, fill the entire frame, clear seam at center with no gutter. Original highly polished anime cel shaded tournament fighting game art with adult anatomy and clean hand-inked edges. Left portrait: Samir, adult Arab male, olive-brown skin, trimmed beard, dark wavy hair under a lightweight sand-colored wrapped headscarf with short tail. Modest practical costume covering chest, neck, arms and legs. Long-sleeved dark rust tunic, sand-colored sleeveless overcoat split for movement, loose charcoal trousers, muted amber sash, worn brown boots. Angular copper embroidery at hems, subtle eight-point rosette on sash clasp. Warm amber tones. Deep ochre and copper glowing abstract sand behind him. Right portrait: Layla, adult Arab woman with warm olive-brown skin and expressive brown eyes, in a securely wrapped dark teal hijab covering all hair and neck, face fully visible. Modest practical costume covering chest, arms and legs. Long-sleeved loose deep-indigo tunic with knee-length split teal overskirt above roomy dark trousers, silver geometric embroidery, flat teal boots, long cuffs. Wrap remains securely on in every pose, zero exposed skin except face and hands. Teal, indigo, silver tones. Cool violet and turquoise lunar background with understated woven diamond accents. Determined friendly-to-competitive expressions, chest-up framing, clean readable faces centered within their own halves. No text or frames.

</details>


The game uses [PixelFX](https://github.com/patch-gg/pixelfx) for the charge, projectile, and impact effects. The selected MIT-licensed source is included under `public/vendor/pixelfx` from commit `5294518ce7c72e48b6100a744596e0acf57f2826`, with its license and notices. The bundled Space Grotesk and Barlow Condensed fonts have their licenses under `public/assets`.

Wi-Fi invites use [QR Code Generator](https://github.com/kazuhikoarase/qrcode-generator), included under `public/vendor/qrcode` with its MIT license. The built-in ImageGen tool was used for the roster portraits in `public/assets/fighters`, the combat sprite atlases in `public/assets/combat`, and the stage in `public/assets/midnight-market.png`. Each combat atlas has twelve full-body poses.

The six Techniques draw on the [PixelFX acting reel](https://github.com/patch-gg/pixelfx#acting). Their original anime-style key poses were created with the built-in ImageGen tool using the existing roster portraits as references. The six-frame atlases are in `public/assets/techniques`.

<details>
<summary>Technique sprite prompt</summary>

> Produce a six-frame, isolated original 2D anime fighting-game technique sprite sheet for [fighter] matched closely to the attached original character portrait and the approved full-body sprite style. Costume: [fighter’s existing costume]. Equipment: [sabre, hammer, or unarmed]. Exactly 3 columns by 2 rows in this order, reading left to right then down. [Six poses covering windup, strike or release, follow-through, and return to guard.] Draw every frame as complete full-body professional hand-inked Japanese cel animation art. Natural adult anatomy, consistent costume and precise outline, same right-facing three-quarter side-on fighting-game camera, dynamic cloth folds, vivid light and readable shapes. Identical scale across cells, anchor each pose to the center of its tile with ample margins and all arms, equipment, hair and feet contained inside that tile. Landscape 3:2 regular layout. Real transparent alpha background, no floor, no grids or frames, no text, no effects or background. This is one single character at six successive key poses. No existing franchise character.

</details>

<details>
<summary>Combat sprite prompt</summary>

Each build used its own roster portrait as a design reference, with the corresponding character's hair, skin tone, costume, and build specified in the prompt.

> Make an ORIGINAL full-body 2D fighting game production sprite sheet of [fighter], based on the supplied original roster portrait (character design and style reference only). Character: [character description]. Match the portrait's premium hand-inked Japanese cel animation look, natural adult anatomy with long legs and head one seventh total body height, sharply drawn cloth folds, angular highlights, grounded convincing athletic poses, clean consistent outlines. Full-body, all body parts visible, no FX, no aura, no stage, no text, no floor, no shadows cast on the background. TRANSPARENT background with real alpha. Landscape 4:3 sheet, exactly 4 columns by 3 rows of identical square cells on an invisible regular grid. A full sprite centered within each cell with generous clear margins on all sides; no strokes or details in another cell. Consistent character dimensions, costume, camera, base position, line weight and scale across every cell. Side-view fighting game camera, right-facing three-quarter view for EVERY pose, no turnaround, opponent always offscreen to the RIGHT. Avoid overdrawing the background with fake checkerboard. The pose order is essential. Row 1 left to right: compact standing fighting guard, forward walking mid-stride, extended right straight punch, extended right side kick with rear foot planted. Row 2 left to right: low crouching guard, powerful vertical rising uppercut fist overhead, alert knees-tucked airborne jump, chest rocked backwards in hit recoil. Row 3 left to right: low forward rush shoulder strike, wide stance two palms extended to the right for an energy release (no energy effect), upright victory fist raised, defeated fallen on their side with feet pointing right. Professional arcade sprite assets. Keep all sprites in their exact cells, independently readable silhouettes and plenty of padding.

</details>

<details>
<summary>Fighter portrait prompt</summary>

> Create ONE image asset for Neon Rumble, a mobile anime martial arts arcade game. An exact 3 columns by 2 rows contact sheet, landscape 3:2 aspect ratio, six identical square cells edge to edge. Individual original character selection portraits from chest up, dramatic cel-shaded hand-drawn anime illustration with confident aggressive linework, luminous aura, 1990s shonen tournament energy, striking skin tones and expressions, no recognizable existing characters, no logos or text. Do not overlap cells, no gutters or frames. Each fighter fills their cell, eyes about 40% down, all heads comfortably inside the assigned square. Top left Ember: warm tan athletic young man, short messy dark plum hair, pink-orange headband and cropped crimson martial jacket, magenta fire. Top middle Volt: brown skin athletic man, spiky silver hair, narrow bright turquoise visor, open deep blue and teal jacket, turquoise lightning. Top right Kestrel: dark brown skin athletic woman with a dynamic high violet ponytail, side bangs, angular violet and indigo martial outfit, lavender wind. Bottom left Sol: golden tan broad muscular man, wavy auburn hair tied short with yellow band, amber sleeveless tournament tunic, gold sun energy. Bottom middle Nyx: light olive athletic woman with short choppy cobalt bob, dark deep blue bodysuit and pale ice collar, ice cyan reflections. Bottom right Onyx: deep brown skin muscular stocky man with shaved sides and tall forest-green textured mohawk, jade sleeveless tactical armor with strong shoulder plates, emerald energy. Make each fighter visually distinct, expressive, in intense three-quarter view toward center. Dark color-coordinated backgrounds with directional lighting and restrained energy streaks. High craft Japanese 2D anime cel animation shading, sharp eyes, consistent drawing style, hard-cropped individual square cells. No writing, emblems, digits, or watermarks.

</details>

<details>
<summary>Stage artwork prompt</summary>

> Use case stylized-concept. Production background for an original 2D arcade fighting game called Neon Rumble. A single panoramic landscape, 16:9, edge-to-edge pixel art scene for a SIDE VIEW fighting arena. Setting: Midnight Market, a dense neon night street in a fictional East Asian city. Moody indigo, purples and inky cobalt, hot-pink and small cyan accents, chunky hand-placed pixels, late 1990s 32-bit arcade background craft. Central distant illuminated buildings recede into lavender haze. Neon market awnings and storefronts frame both sides. Plenty of low-contrast dark quiet open space through the middle for UI and fighter readability. Broad flat rain-slick brick pavement at bottom quarter, seen in shallow perspective, a clear contiguous horizontal combat floor around 84 percent of image height. Magenta reflections and a few puddles. Include graphic architectural detail and overhead wires. No characters, no silhouettes of people, no UI, no frame, no readable words or text, no logo, no watermarks. Keep pixel art rich, expertly composed, and especially dark toward the top, with saturated sign lighting at the sides.

</details>
