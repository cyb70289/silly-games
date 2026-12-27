# Silly Games

Personal repo for vibe-coding small 解压小游戏 with kids, to spark their interest and skill in vibe coding. Keep everything fun and simple.

## Games

- One subdir per game (e.g. `cup-noodle/`).
- Players open a single `index.html`; assets may live in the game subdir. When a game outgrows one file, keep sources in `src/` and build `index.html` with `./build.sh` (see `cup-noodle/`).
- Simple, funny, cartoon-style UI; controls must work on a MacBook touchpad.
- No per-game README — code and UI explain themselves. Minimal tests only.

## Publishing

- While developing or changing a game, do not update `README.md` and do not create a snapshot.
- Only when the user asks to publish a game: capture an attractive `<game>/snapshot.png` (600×375), add its column in `README.md` (image links to `https://cyb70289.github.io/silly-games/<game>/`), commit and push. GitHub Pages redeploys automatically on push.

## Language

- In-game text: Chinese.
- Code and comments: English (Chinese only when necessary).
- Replies to the user: Chinese.

## Working with the user

- The user is a kid, new to coding; input may be vague, incoherent, or broken. Infer intent, ask clarifying questions, and align on requirements before writing code.
