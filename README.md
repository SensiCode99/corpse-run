![Corpse Run](assets/banner.svg)

**▶ [Play free](https://games.sensicode99.com/corpse-run/)** · 📱 Mobile ready · [MIT License](LICENSE) · [All SensiCode99 games](https://games.sensicode99.com)

# 👻 Corpse Run

**Benedict died. Again. The walk back is the game.**

An original side-scrolling endless runner in a single HTML file — vanilla
JavaScript + canvas, zero dependencies, zero external assets. All art is
emoji and canvas shapes, and the music/SFX are synthesized live in
WebAudio. No build step: just open `index.html` in a browser and run.

Play it live (with its sister games) at
**[games.sensicode99.com](https://games.sensicode99.com)**

## The joke

Every World of Warcraft player knows the real boss fight: dying deep in a
jungle and having to run your ghost all the way back to your corpse.
Benedict Bananabread — warrior, professional walker, mount fund still at
47 gold — has made that walk more times than he can count. This time,
you're the ghost.

## How to play

- 🏃 Your ghost **runs automatically** through the Riverglades jungle.
- ⬆️ **Space / ↑ / W / Click / Tap** — jump. Press again mid-air to
  **double-jump**.
- ⬇️ **↓ / S** (hold) — **duck**. Ducking mid-air is a **slam**: it drops
  you straight back to earth, which is how you land between paired
  obstacles instead of floating into the second one.
- 🦖 Jump the **raptors**, **vipers**, **rocks** and **puddles**. Touch
  one and the run ends — you died. Again.
- 🦇 Past **500m**, **bats** join the hunt at head height — jumping is
  exactly the wrong move. Stay low and duck under them.
- 🪵 Past **1000m**, **fallen logs** (wide — commit to the jump) join
  the trail, and obstacles sometimes come in pairs (that's what the
  double-jump and the slam are for).
- 🪙 Collect **gold coins** along the way. The mount fund grows even in
  death.
- 🪦 Every **500m** you pass a graveyard checkpoint — and the run gets
  a little faster.
- ⏸️ **P** pauses. Your best distance is saved in the browser.

## Controls

| Action | Desktop | Mobile |
|---|---|---|
| Jump | SPACE, ↑, W, or mouse click | Tap the screen |
| Duck / slam | ↓ or S (hold to duck) | ▼ Duck button (hold), or swipe down |
| Start / restart | Enter (or SPACE on the menu) | Tap the button |
| Pause | P | Pause button |
| Mute | M | 🔊 button |

## Tech

- One self-contained `index.html` (~59 KB). Canvas rendering, parallax
  jungle layers drawn from seeded silhouettes, fixed-timestep-friendly
  physics, `localStorage` high score.
- Works on desktop and mobile (tap to jump, hold to duck, responsive
  canvas).

## License

MIT — see [LICENSE](LICENSE). Fork it, remix it, make Benedict's walk
back shorter. Built something better with your AI? Open a pull request.
