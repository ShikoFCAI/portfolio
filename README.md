# Sherif Aboraya · Portfolio

My personal developer portfolio: 4+ years of frontend experience building production web apps for government, media and enterprise clients across Kuwait, the UAE, Denmark and Egypt.

**Live:** [sherif-aboraya-portfolio.vercel.app](https://sherif-aboraya-portfolio.vercel.app/) · **Drive mode:** [/?drive](https://sherif-aboraya-portfolio.vercel.app/?drive)

## 🏎️ The Career Drive

The portfolio has a second way to read it: a small, drivable 3D open world built from the résumé data.

- **Career Road**: drive up through each job in chronological order, ending at the **Hire Me** finish gate (confetti included)
- **Project District**: billboards showing real project screenshots, with a details card when you pull up
- **Skills Park**: every skill is a physics crate. Knock them over.
- **Campus**: education monument, certification trophies, and a jump ramp
- 14 collectible stars, drifting (handbrake), boost, skid marks, three camera modes, minimap, quick travel, an opt-in synth engine sound and touch controls on phones

Open it from the hero button, the **Drive** pill in the nav, the `?drive` URL, or the Konami code (↑↑↓↓←→←→BA).

Under the hood it's plain [Three.js](https://threejs.org/) with a hand-written arcade physics model (grip-based drifting, ramp ballistics, oriented-box crate collisions). All geometry is procedural and all signage is drawn to canvas textures, so there are no model files. The whole thing is lazy-loaded: the main site ships ~48 KB of gzipped JS, and Three.js only downloads when someone actually starts driving. On slow devices it lowers resolution and then turns off shadows on its own.

## Highlights

- Single source of truth for all résumé content in [`src/data/resume.ts`](src/data/resume.ts), shared by the site and the 3D world
- Native GitHub contribution heatmap and stats (live data, hover tooltips, screen-reader table)
- Interactive particle constellation, typewriter roles, 3D-tilt project cards, animated counters
- Downloadable PDF résumé, Open Graph social card, WebP images (~620 KB total, down from 7.4 MB)
- Fully responsive

## Tech Stack

- **Vue 3** + **TypeScript** + **Vite**
- **Tailwind CSS v4**
- **Three.js** (Drive Mode)

## Getting Started

```bash
pnpm install
pnpm dev
```

## Build

```bash
pnpm build
```

## Project Structure

```
src/
├── data/resume.ts              # All résumé content (experience, projects, skills, education…)
├── drive/engine.ts             # Drive Mode: world builder, car physics, collisions, minimap
├── components/
│   ├── drive/DriveMode.vue     # Drive Mode HUD, zone cards, touch controls (lazy-loaded)
│   ├── HeroSection.vue         # Landing with particles, photo, typing effect, stats
│   ├── ExperienceSection.vue   # Work history timeline
│   ├── ProjectsSection.vue     # Project cards with screenshots & 3D tilt
│   ├── SkillsSection.vue       # Categorized skills
│   ├── EducationSection.vue    # Degree, certifications, languages
│   ├── GitHubStats.vue         # Contribution heatmap + stats
│   ├── ContactSection.vue      # Contact info & CTA
│   └── …                       # Nav, footer, scroll progress, toasts
├── composables/                # Scroll reveal, typing effect, drive mode & toast state
└── style.css                   # Global styles, gradient utilities, effects
```

## License

MIT
