# Riftline

A 3D tactical tower-battle game for the browser, built with three.js. It plays like Clash Royale with one big twist: both players plan their moves in secret while time is frozen, then everything is revealed at once.

**Play it:** once GitHub Pages is switched on (see below), the game runs at `https://<your-username>.github.io/<repo-name>/`.

## How to play

1. **Win** by destroying the enemy Core. If nobody does, the side that destroyed more Spires after 12 pulses wins.
2. **Pulses.** Every pulse starts with a **Plan Phase**: time freezes for 8 seconds. Pick a card, then tap your half of the arena. You can plan up to 2 cards per pulse.
3. **Secret plans.** You can't see the enemy's plan and they can't see yours. Press **Lock In** (or wait for the timer) and both plans are revealed and deployed together. Then the battle runs for 10 seconds.
4. **Move the river.** The river has three bridge slots but only two bridges. **Shift bridge** costs 2 Charge: tap a bridge and it slides into the empty slot. Every troop heading for it has to reroute. If your shift catches enemy troops, you get **+1 Charge** (a "read").
5. **No lucky draws.** All 8 cards are always in your hand. A card you play recharges for a few pulses, and the enemy can see which of your cards are recharging (you can see theirs too, at the top left).
6. **Charge.** You gain 3 Charge per pulse, up to 10. Unspent Charge carries over.

**Card guide.** Tap **Cards & upgrades** on the title screen, or right-click / press and hold any card in your hand during a match (the game pauses). Each card shows its stats, what it is strong and weak against, which cards it works well with, and a tactic tip.

**Upgrades.** Every card goes from level 1 to 10; each level adds 8% health and damage. You earn Shards after every match: 150 for a win, 90 for a draw, 60 for a loss, plus 20 per good read and 30 per Spire you take. Progress is saved in your browser. The enemy's level matches yours on Veteran, is one lower on Recruit and one higher on Warlord.

**Phone and tablet:** tap a card, then tap your half to place it · tap a planned card to take it back · tap **Shift bridge**, then a bridge · tap **Lock In** · press and hold a card for its details.

**Mouse and keyboard:** click to place, right-click a card for details · `1`–`8` pick a card · `B` shift bridge · `Space` lock in · `Esc` cancel or close.

## Champions

| Card | Cost | Role |
| --- | --- | --- |
| Gorran, the Bulwark | 5 | Tank that ignores troops and attacks buildings |
| Captain Ressa, Vale Lancers | 2 | Squad of 3 fast spears |
| Kestrel, the Sparkwing | 3 | Flyer, ignores bridges, chain lightning |
| The Lantern Warden | 3 | Defensive building that slows enemies |
| Bramble, Siege Sapper | 4 | Long-range mortar with area damage |
| Ysolde, the Shard Mage | 4 | Splash caster that hits air |
| The Hollow (Swarmlings) | 2 | Six fast crawlers |
| Nyx, Frostline | 3 | Spell: freezes and damages a whole lane |

## Publish on GitHub Pages

1. Create a new **public** repository on GitHub.
2. Upload everything in this folder (`index.html`, `js/`, `assets/`, `README.md`) to the root of the `main` branch.
3. In the repository, go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute or two, the game is live at `https://<your-username>.github.io/<repo-name>/`.

## Install it like an app

On a phone, open the game in the browser and choose **Add to Home Screen** (Safari: Share button; Chrome: menu). On desktop Chrome or Edge, use the install icon in the address bar. The game gets Gorran's helmet as its icon and opens full screen.

## Sound

All sound is synthesised in the browser: distant thunder, steel clashes, lightning, mortar fire, explosions, cracking ice, grinding bridges and splashes, positioned left and right to match the action. Time freezing muffles everything. Use the **Sound** button to mute. To swap in real recordings, see `assets/sfx/README.md`.

## Run it locally

Open `index.html` in a browser, or serve the folder with any static server, for example `python -m http.server`, and visit `http://localhost:8000`.

Add `?speed=2` to the URL to play at double speed.

## Project layout

```
index.html          page, HUD and styles
js/three.min.js     three.js r159 (MIT licence, bundled so the game has no outside dependencies)
js/game.js          the whole game: arena, units, AI, effects, UI
js/audio.js         synthesised spatial sound, ambience and reverb
assets/sfx/         optional real sound files (see assets/sfx/README.md)
assets/cards/       champion card art
assets/splash/      title screen art
assets/icons/       home-screen and browser icons (Gorran's helmet)
manifest.webmanifest  lets phones and desktops install the game as an app
```

## Credits

- 3D engine: [three.js](https://threejs.org) r159, MIT licence, © 2010–2023 three.js authors.
- Champion art was generated for Riftline with Google Gemini.
- Fonts: Chakra Petch and Inter from Google Fonts.
