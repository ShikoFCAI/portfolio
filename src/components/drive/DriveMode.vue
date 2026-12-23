<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from "vue";
import { DriveGame, type InputKey, type Zone } from "../../drive/engine";
import {
  certifications,
  education,
  experiences,
  languages,
  profile,
  projects,
  skillCategories,
} from "../../data/resume";

const emit = defineEmits<{ close: [] }>();

const stage = ref<HTMLDivElement | null>(null);
const minimap = ref<HTMLCanvasElement | null>(null);
const game = shallowRef<DriveGame | null>(null);

const failed = ref(false);
const showIntro = ref(true);
const showHelp = ref(false);
const finished = ref(false);
const travelOpen = ref(false);
const sound = ref(false);
const camMode = ref(0);
const camLabels = ["Chase cam", "High cam", "Top-down"];

const zone = ref<Zone | null>(null);
const dismissed = ref<string | null>(null);
const zoneKey = computed(() => (zone.value ? JSON.stringify(zone.value) : null));
const cardVisible = computed(
  () => !!card.value && !showIntro.value && !finished.value && dismissed.value !== zoneKey.value,
);
const speed = ref(0);
const fuel = ref(1);
const boosting = ref(false);
const drifting = ref(false);
const airborne = ref(false);
const stars = ref(0);
const totalStars = ref(0);

const isTouch =
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

interface Toast {
  id: number;
  text: string;
}
const toasts = ref<Toast[]>([]);
let toastId = 0;
function toast(text: string) {
  const id = ++toastId;
  toasts.value.push({ id, text });
  if (toasts.value.length > 3) toasts.value.shift();
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, 2600);
}

/* ---------- zone card content ---------- */

interface Card {
  eyebrow: string;
  title: string;
  subtitle?: string;
  meta?: string;
  color: string;
  bullets?: string[];
  chips?: string[];
  links?: { label: string; href: string }[];
  groups?: { title: string; items: string[] }[];
  image?: string;
}

const card = computed<Card | null>(() => {
  const z = zone.value;
  if (!z) return null;
  switch (z.kind) {
    case "welcome":
      return {
        eyebrow: "Start line",
        title: profile.name,
        subtitle: `${profile.title} · ${profile.specialty} · 4+ years`,
        color: "#22d3ee",
        bullets: [profile.summary],
        links: [
          { label: "Download résumé", href: profile.resumeUrl },
          { label: "LinkedIn", href: profile.linkedin },
        ],
      };
    case "experience": {
      const e = experiences[z.index];
      return {
        eyebrow: e.period,
        title: e.company,
        subtitle: e.role,
        meta: e.location,
        color: e.color,
        bullets: e.description,
        chips: e.technologies,
        links: [{ label: "Company site", href: e.link }],
      };
    }
    case "project": {
      const p = projects[z.index];
      return {
        eyebrow: p.badge ?? "Project",
        title: p.name,
        subtitle: p.tagline,
        color: p.accentColor,
        bullets: [p.description, ...p.highlights],
        chips: p.technologies,
        links: p.link ? [{ label: "Visit live site", href: p.link }] : undefined,
      };
    }
    case "skills":
      return {
        eyebrow: "Skills Park",
        title: "Tech stack",
        subtitle: "Go on, knock the crates over.",
        color: "#fbbf24",
        groups: skillCategories.map((c) => ({
          title: c.title,
          items: c.skills.map((s) => s.name),
        })),
      };
    case "education":
      return {
        eyebrow: "Campus",
        title: education.school,
        subtitle: `${education.degree} · ${education.faculty}`,
        meta: education.period,
        color: "#38bdf8",
        groups: [
          {
            title: "Certifications",
            items: certifications.map((c) => `${c.name} (${c.detail})`),
          },
          {
            title: "Languages",
            items: languages.map((l) => `${l.name}: ${l.level}`),
          },
        ],
        links: certifications.map((c) => ({ label: `${c.issuer} certificate`, href: c.link })),
      };
    case "contact":
      return {
        eyebrow: "Finish line",
        title: "Let's work together",
        subtitle: "Available for full-time & freelance roles",
        color: "#34d399",
        bullets: [`${profile.email}`, profile.phone],
        links: [
          { label: "Email me", href: `mailto:${profile.email}` },
          { label: "LinkedIn", href: profile.linkedin },
          { label: "Résumé (PDF)", href: profile.resumeUrl },
        ],
      };
  }
  return null;
});

/* ---------- lifecycle ---------- */

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") {
    if (finished.value) finished.value = false;
    else emit("close");
  } else if (e.code === "KeyC") {
    camMode.value = (camMode.value + 1) % 3;
  } else if (e.code === "KeyM") {
    toggleSound();
  }
}

let prevOverflow = "";

onMounted(() => {
  prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  window.addEventListener("keydown", onKey);
  if (!stage.value || !minimap.value) return;
  try {
    const g = new DriveGame(stage.value, minimap.value, {
      zone: (z) => {
        zone.value = z;
        dismissed.value = null;
      },
      collect: (n, total) => {
        stars.value = n;
        totalStars.value = total;
        if (n > 0) toast(`★ ${n} / ${total}`);
      },
      telemetry: (t) => {
        speed.value = t.speed;
        fuel.value = t.boost;
        boosting.value = t.boosting;
        drifting.value = t.drifting;
        airborne.value = t.airborne;
      },
      toast,
      finish: () => {
        finished.value = true;
      },
      firstInput: () => {
        showIntro.value = false;
      },
    });
    g.start();
    game.value = g;
    if (new URLSearchParams(location.search).has("debug")) {
      (window as unknown as { __drive: DriveGame }).__drive = g;
    }
  } catch (err) {
    console.error(err);
    failed.value = true;
  }
});

onUnmounted(() => {
  document.body.style.overflow = prevOverflow;
  window.removeEventListener("keydown", onKey);
  game.value?.dispose();
  game.value = null;
});

/* ---------- HUD actions ---------- */

function blurTarget(e: Event) {
  (e.currentTarget as HTMLElement | null)?.blur();
}

function toggleSound(e?: Event) {
  sound.value = !sound.value;
  game.value?.setSound(sound.value);
  if (e) blurTarget(e);
}

function cycleCamera(e: Event) {
  camMode.value = game.value?.toggleCamera() ?? 0;
  blurTarget(e);
}

function travel(
  dest: "career" | "projects" | "skills" | "campus" | "finish",
  e: Event,
) {
  game.value?.teleport(dest);
  travelOpen.value = false;
  showIntro.value = false;
  blurTarget(e);
}

function startDriving(e: Event) {
  showIntro.value = false;
  blurTarget(e);
}

function press(key: InputKey, on: boolean, e?: PointerEvent) {
  if (e && on) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  game.value?.setInput(key, on);
}

const speedPct = computed(() => Math.min(100, (speed.value / 220) * 100));
</script>

<template>
  <div class="drive-root fixed inset-0 z-100 overflow-hidden bg-slate-950 text-slate-100 select-none">
    <div ref="stage" class="absolute inset-0"></div>

    <!-- WebGL fallback -->
    <div
      v-if="failed"
      class="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <p class="text-2xl font-bold">Your browser couldn't start the 3D engine.</p>
      <p class="text-slate-400 max-w-md">
        Drive Mode needs WebGL. Everything on the regular site still works.
      </p>
      <button
        class="px-6 py-3 rounded-xl font-semibold bg-cyan-500 text-slate-950"
        @click="emit('close')"
      >
        Back to the site
      </button>
    </div>

    <!-- Top bar -->
    <div class="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
      <div class="flex items-center gap-2 pointer-events-auto">
        <button class="hud-btn" @click="emit('close')" aria-label="Exit drive mode">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7" />
          </svg>
          <span>Exit<span class="hidden sm:inline"> (Esc)</span></span>
        </button>
        <div class="hidden md:flex hud-panel px-3 py-2 text-sm font-semibold items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          The Career Drive
        </div>
      </div>

      <div class="flex items-center gap-2 pointer-events-auto flex-wrap justify-end">
        <div class="hud-panel px-3 py-2 text-sm font-bold text-yellow-300" title="Stars collected">
          ★ {{ stars }}/{{ totalStars }}
        </div>
        <div class="relative">
          <button
            class="hud-btn"
            @click="travelOpen = !travelOpen"
            :aria-expanded="travelOpen"
            aria-label="Quick travel"
          >
            🧭<span class="hidden sm:inline">Quick travel</span>
          </button>
          <div
            v-if="travelOpen"
            class="absolute right-0 mt-2 w-52 hud-panel p-1.5 flex flex-col text-sm"
          >
            <button class="travel-item" @click="travel('career', $event)">
              <span class="dot bg-emerald-400"></span>Career Road
            </button>
            <button class="travel-item" @click="travel('projects', $event)">
              <span class="dot bg-violet-400"></span>Project District
            </button>
            <button class="travel-item" @click="travel('skills', $event)">
              <span class="dot bg-amber-400"></span>Skills Park
            </button>
            <button class="travel-item" @click="travel('campus', $event)">
              <span class="dot bg-sky-400"></span>Campus &amp; Ramp
            </button>
            <button class="travel-item" @click="travel('finish', $event)">
              <span class="dot bg-emerald-300"></span>Hire Me gate
            </button>
          </div>
        </div>
        <button class="hud-btn" @click="cycleCamera" title="Camera (C)">
          🎥<span class="hidden sm:inline">{{ camLabels[camMode] }}</span>
        </button>
        <button class="hud-btn" @click="toggleSound" :title="sound ? 'Mute (M)' : 'Sound on (M)'">
          {{ sound ? "🔊" : "🔇" }}
        </button>
        <button
          v-if="!isTouch"
          class="hud-btn"
          @click="
            showHelp = !showHelp;
            blurTarget($event);
          "
          aria-label="Controls"
        >
          ?
        </button>
      </div>
    </div>

    <!-- Toasts -->
    <div class="absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
      <TransitionGroup name="toast">
        <div
          v-for="t in toasts"
          :key="t.id"
          class="px-5 py-2 rounded-full font-black tracking-wide text-slate-950 shadow-2xl"
          style="background: linear-gradient(90deg, #fde047, #f472b6)"
        >
          {{ t.text }}
        </div>
      </TransitionGroup>
    </div>

    <!-- Zone info card -->
    <Transition name="card">
      <aside
        v-if="cardVisible && card"
        :key="card.title"
        class="zone-card absolute hud-panel overflow-y-auto"
        :class="isTouch ? 'top-16 left-3 right-3 max-h-[34vh] p-4 text-[0.95em]' : 'top-20 left-4 w-[400px] max-h-[calc(100vh-14rem)] p-6'"
        :style="{ borderColor: card.color + '66', boxShadow: `0 0 40px ${card.color}22` }"
      >
        <button
          class="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/60 transition"
          aria-label="Hide card"
          @click="dismissed = zoneKey"
        >
          ✕
        </button>
        <p class="text-xs font-bold uppercase tracking-widest mb-1" :style="{ color: card.color }">
          {{ card.eyebrow }}
        </p>
        <h3 class="text-2xl font-black leading-tight">{{ card.title }}</h3>
        <p v-if="card.subtitle" class="text-slate-300 font-medium mt-1">{{ card.subtitle }}</p>
        <p v-if="card.meta" class="text-slate-500 text-sm mt-0.5">{{ card.meta }}</p>

        <ul v-if="card.bullets" class="mt-4 space-y-2">
          <li
            v-for="(b, i) in card.bullets"
            :key="i"
            class="flex gap-2 text-sm leading-relaxed text-slate-300"
          >
            <span :style="{ color: card.color }">▹</span><span>{{ b }}</span>
          </li>
        </ul>

        <div v-if="card.groups" class="mt-4 space-y-3">
          <div v-for="g in card.groups" :key="g.title">
            <p class="text-xs uppercase tracking-wider text-slate-500 font-bold mb-1.5">{{ g.title }}</p>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="it in g.items"
                :key="it"
                class="px-2 py-0.5 rounded-md text-xs bg-slate-800 text-slate-200 border border-slate-700"
                >{{ it }}</span
              >
            </div>
          </div>
        </div>

        <div v-if="card.chips" class="mt-4 flex flex-wrap gap-1.5">
          <span
            v-for="c in card.chips"
            :key="c"
            class="px-2.5 py-0.5 rounded-full text-xs font-semibold border"
            :style="{ color: card.color, borderColor: card.color + '55', background: card.color + '15' }"
            >{{ c }}</span
          >
        </div>

        <div v-if="card.links" class="mt-5 flex flex-wrap gap-2">
          <a
            v-for="l in card.links"
            :key="l.href"
            :href="l.href"
            :target="l.href.startsWith('http') ? '_blank' : undefined"
            rel="noopener"
            class="px-3.5 py-2 rounded-lg text-sm font-bold text-slate-950 hover:brightness-110 transition"
            :style="{ background: card.color }"
            >{{ l.label }}</a
          >
        </div>
      </aside>
    </Transition>

    <!-- Speedometer -->
    <div
      class="absolute pointer-events-none"
      :class="isTouch ? 'top-16 right-3' : 'bottom-5 left-5'"
      v-show="!(isTouch && cardVisible)"
    >
      <div class="hud-panel px-4 py-3 min-w-[150px]">
        <div class="flex items-baseline gap-1">
          <span class="text-4xl font-black tabular-nums" :class="boosting ? 'text-cyan-300' : ''">{{ speed }}</span>
          <span class="text-xs text-slate-400 font-bold">KM/H</span>
        </div>
        <div class="h-1.5 mt-1 rounded-full bg-slate-800 overflow-hidden">
          <div
            class="h-full rounded-full transition-[width] duration-100"
            :style="{ width: speedPct + '%', background: 'linear-gradient(90deg,#22d3ee,#a78bfa,#f472b6)' }"
          ></div>
        </div>
        <div class="flex items-center gap-2 mt-2">
          <span class="text-[10px] font-bold text-slate-400 w-10">BOOST</span>
          <div class="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div class="h-full rounded-full bg-cyan-400" :style="{ width: fuel * 100 + '%' }"></div>
          </div>
        </div>
        <div class="h-4 mt-1 text-[11px] font-black tracking-widest">
          <span v-if="airborne" class="text-pink-400">AIRBORNE</span>
          <span v-else-if="drifting" class="text-amber-300">DRIFTING</span>
          <span v-else-if="boosting" class="text-cyan-300">BOOST</span>
        </div>
      </div>
    </div>

    <!-- Minimap -->
    <div
      class="absolute pointer-events-none"
      :class="isTouch ? 'hidden' : 'bottom-5 right-5'"
    >
      <canvas
        ref="minimap"
        class="w-[170px] h-[170px] rounded-xl border border-slate-700/70 shadow-2xl"
      ></canvas>
    </div>

    <!-- Touch controls -->
    <template v-if="isTouch && !failed">
      <div class="absolute left-4 flex gap-3" style="bottom: max(1.25rem, env(safe-area-inset-bottom))">
        <button
          class="touch-btn"
          @pointerdown="press('left', true, $event)"
          @pointerup="press('left', false)"
          @pointercancel="press('left', false)"
          @contextmenu.prevent
          aria-label="Steer left"
        >◀</button>
        <button
          class="touch-btn"
          @pointerdown="press('right', true, $event)"
          @pointerup="press('right', false)"
          @pointercancel="press('right', false)"
          @contextmenu.prevent
          aria-label="Steer right"
        >▶</button>
      </div>
      <div class="absolute right-4 flex items-end gap-3" style="bottom: max(1.25rem, env(safe-area-inset-bottom))">
        <div class="flex flex-col gap-3">
          <button
            class="touch-btn small"
            @pointerdown="press('boost', true, $event)"
            @pointerup="press('boost', false)"
            @pointercancel="press('boost', false)"
            @contextmenu.prevent
          >BOOST</button>
          <button
            class="touch-btn small"
            @pointerdown="press('drift', true, $event)"
            @pointerup="press('drift', false)"
            @pointercancel="press('drift', false)"
            @contextmenu.prevent
          >DRIFT</button>
        </div>
        <div class="flex flex-col gap-3">
          <button
            class="touch-btn gas"
            @pointerdown="press('up', true, $event)"
            @pointerup="press('up', false)"
            @pointercancel="press('up', false)"
            @contextmenu.prevent
            aria-label="Accelerate"
          >GAS</button>
          <button
            class="touch-btn"
            @pointerdown="press('down', true, $event)"
            @pointerup="press('down', false)"
            @pointercancel="press('down', false)"
            @contextmenu.prevent
            aria-label="Brake / reverse"
          >REV</button>
        </div>
      </div>
    </template>

    <!-- Intro / help -->
    <Transition name="fade">
      <div
        v-if="(showIntro || showHelp) && !failed"
        class="absolute inset-0 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
        @click.self="
          showIntro = false;
          showHelp = false;
        "
      >
        <div class="hud-panel max-w-lg w-full p-6 md:p-8 text-center">
          <p class="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300 mb-2">Drive mode</p>
          <h2 class="text-3xl md:text-4xl font-black mb-2">
            <span class="text-gradient-rainbow">The Career Drive</span>
          </h2>
          <p class="text-slate-300 mb-6">
            My résumé as a small open world. Drive up <b class="text-emerald-300">Career Road</b> to
            the <b class="text-emerald-300">Hire Me</b> gate, tour the
            <b class="text-violet-300">Project District</b>, wreck the
            <b class="text-amber-300">Skills Park</b> and hit the ramp. There are
            {{ totalStars || 14 }} ★ to find.
          </p>
          <div v-if="!isTouch" class="grid grid-cols-2 gap-2 text-sm text-left mb-6">
            <div class="key-row"><kbd>W A S D</kbd> / <kbd>↑←↓→</kbd><span>Drive</span></div>
            <div class="key-row"><kbd>Space</kbd><span>Handbrake / drift</span></div>
            <div class="key-row"><kbd>Shift</kbd><span>Boost</span></div>
            <div class="key-row"><kbd>C</kbd><span>Camera</span></div>
            <div class="key-row"><kbd>R</kbd><span>Reset car</span></div>
            <div class="key-row"><kbd>H</kbd> <kbd>M</kbd><span>Horn / sound</span></div>
          </div>
          <p v-else class="text-sm text-slate-400 mb-6">
            Use the on-screen pedals and arrows. Try <b>Quick travel</b> to jump around.
          </p>
          <button
            class="px-8 py-3 rounded-xl font-black text-slate-950 hover:scale-105 transition-transform"
            style="background: linear-gradient(90deg, #22d3ee, #a78bfa, #f472b6)"
            @click="
              startDriving($event);
              showHelp = false;
            "
          >
            {{ showIntro ? "Start the engine" : "Back to driving" }}
          </button>
          <p class="text-xs text-slate-500 mt-4">
            In a hurry? Exit to see the regular portfolio.
          </p>
        </div>
      </div>
    </Transition>

    <!-- Finish celebration -->
    <Transition name="fade">
      <div
        v-if="finished"
        class="absolute inset-0 flex items-center justify-center p-4 bg-slate-950/50"
        @click.self="finished = false"
      >
        <div class="hud-panel max-w-md w-full p-7 text-center border-emerald-400/40">
          <div class="text-5xl mb-2">🏁</div>
          <h2 class="text-3xl font-black mb-2">You reached the finish line!</h2>
          <p class="text-slate-300 mb-6">
            Next stop is your team. I'm open to full-time and freelance frontend roles. Let's talk.
          </p>
          <div class="flex flex-col gap-2">
            <a
              :href="`mailto:${profile.email}`"
              class="px-5 py-3 rounded-xl font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition"
              >Email {{ profile.email }}</a
            >
            <a
              :href="profile.linkedin"
              target="_blank"
              rel="noopener"
              class="px-5 py-3 rounded-xl font-bold border border-slate-600 hover:border-emerald-400 transition"
              >Connect on LinkedIn</a
            >
            <a
              :href="profile.resumeUrl"
              target="_blank"
              class="px-5 py-3 rounded-xl font-bold border border-slate-600 hover:border-emerald-400 transition"
              >Download résumé (PDF)</a
            >
          </div>
          <button class="mt-5 text-sm text-slate-400 hover:text-white" @click="finished = false">
            Keep driving →
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.drive-root {
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
}
.hud-panel {
  background: rgba(10, 14, 32, 0.78);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(100, 116, 139, 0.35);
  border-radius: 1rem;
}
.hud-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.8rem;
  border-radius: 0.75rem;
  font-size: 0.875rem;
  font-weight: 700;
  background: rgba(10, 14, 32, 0.78);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(100, 116, 139, 0.35);
  transition: border-color 0.2s, background 0.2s;
}
.hud-btn:hover {
  border-color: rgba(34, 211, 238, 0.7);
  background: rgba(15, 23, 42, 0.9);
}
.travel-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.7rem;
  border-radius: 0.6rem;
  text-align: left;
  font-weight: 600;
}
.travel-item:hover {
  background: rgba(51, 65, 85, 0.6);
}
.dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 9999px;
}
.key-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  background: rgba(30, 41, 59, 0.6);
  color: #94a3b8;
  flex-wrap: wrap;
}
.key-row span {
  margin-left: auto;
  color: #e2e8f0;
  font-weight: 600;
}
kbd {
  font-family: ui-monospace, monospace;
  font-size: 0.72rem;
  padding: 0.1rem 0.4rem;
  border-radius: 0.35rem;
  background: #0f172a;
  border: 1px solid #475569;
  color: #e2e8f0;
}
.touch-btn {
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 1.25rem;
  font-weight: 900;
  font-size: 1.1rem;
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.4);
  backdrop-filter: blur(8px);
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
.touch-btn:active {
  background: rgba(34, 211, 238, 0.35);
}
.touch-btn.small {
  width: 4rem;
  height: 3rem;
  font-size: 0.7rem;
}
.touch-btn.gas {
  height: 6rem;
  background: rgba(16, 185, 129, 0.3);
}
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.9);
}
.card-enter-active,
.card-leave-active {
  transition: all 0.3s ease;
}
.card-enter-from,
.card-leave-to {
  opacity: 0;
  transform: translateX(-16px);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.fade-leave-active,
.card-leave-active {
  pointer-events: none;
}
</style>
