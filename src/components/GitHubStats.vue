<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { useScrollAnimation } from "../composables/useScrollAnimation";
import { profile } from "../data/resume";

useScrollAnimation();

const githubUsername = profile.githubUsername;

interface Day {
  date: string;
  count: number;
  level: number;
}

const days = ref<Day[]>([]);
const total = ref(0);
const repos = ref<number | null>(null);
const status = ref<"loading" | "ready" | "error">("loading");
const langsFailed = ref(false);

// One hue, dark → bright on the dark surface (sequential ramp)
const LEVEL_COLORS = ["#1e293b", "#4c1d95", "#6d28d9", "#8b5cf6", "#c4b5fd"];
const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LEFT = 30;
const TOP = 20;

onMounted(async () => {
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${githubUsername}?y=last`,
    );
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as {
      total: { lastYear: number };
      contributions: Day[];
    };
    days.value = data.contributions;
    total.value = data.total.lastYear;
    status.value = "ready";
    // on narrow screens, start the scrollable heatmap at the most recent weeks
    await nextTick();
    if (scroller.value) scroller.value.scrollLeft = scroller.value.scrollWidth;
  } catch {
    status.value = "error";
  }
  try {
    const res = await fetch(`https://api.github.com/users/${githubUsername}`);
    if (res.ok) repos.value = ((await res.json()) as { public_repos: number }).public_repos;
  } catch {
    /* optional */
  }
});

const parse = (d: string) => new Date(d + "T00:00:00");

// Lay days out into week columns (Sunday-first, like GitHub)
const weeks = computed(() => {
  if (!days.value.length) return [] as (Day | null)[][];
  const cols: (Day | null)[][] = [];
  let col: (Day | null)[] = Array(parse(days.value[0].date).getDay()).fill(null);
  for (const d of days.value) {
    col.push(d);
    if (col.length === 7) {
      cols.push(col);
      col = [];
    }
  }
  if (col.length) cols.push(col);
  return cols;
});

const monthLabels = computed(() => {
  const labels: { x: number; text: string }[] = [];
  let last = -1;
  weeks.value.forEach((w, i) => {
    const first = w.find((d) => d) as Day | undefined;
    if (!first) return;
    const m = parse(first.date).getMonth();
    if (m !== last) {
      if (i < weeks.value.length - 2)
        labels.push({
          x: LEFT + i * STEP,
          text: parse(first.date).toLocaleString("en-US", { month: "short" }),
        });
      last = m;
    }
  });
  // avoid overlapping first label
  if (labels.length > 1 && labels[1].x - labels[0].x < STEP * 3) labels.shift();
  return labels;
});

const svgWidth = computed(() => LEFT + weeks.value.length * STEP);
const svgHeight = TOP + 7 * STEP;

const stats = computed(() => {
  let longest = 0;
  let run = 0;
  let best: Day | null = null;
  for (const d of days.value) {
    run = d.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (!best || d.count > best.count) best = d;
  }
  // current streak: allow today to be empty
  let current = 0;
  for (let i = days.value.length - 1; i >= 0; i--) {
    if (days.value[i].count > 0) current++;
    else if (i === days.value.length - 1) continue;
    else break;
  }
  const active = days.value.filter((d) => d.count > 0).length;
  return { longest, current, best, active };
});

const monthlyTotals = computed(() => {
  const map = new Map<string, number>();
  for (const d of days.value) {
    const key = parse(d.date).toLocaleString("en-US", { month: "long", year: "numeric" });
    map.set(key, (map.get(key) ?? 0) + d.count);
  }
  return [...map.entries()];
});

const fmtDate = (d: string) =>
  parse(d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

// Tooltip
const tip = ref<{ x: number; y: number; day: Day } | null>(null);
const scroller = ref<HTMLElement | null>(null);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const wrap = ref<HTMLElement | null>(null);
function showTip(e: MouseEvent, day: Day) {
  const host = wrap.value?.getBoundingClientRect();
  const cell = (e.currentTarget as SVGElement).getBoundingClientRect();
  if (!host) return;
  tip.value = {
    x: cell.left - host.left + cell.width / 2,
    y: cell.top - host.top,
    day,
  };
}
</script>

<template>
  <section id="github" class="py-20 bg-slate-800/50 border-t border-slate-800/50">
    <div class="container mx-auto px-6">
      <div class="max-w-6xl mx-auto">
        <h2
          class="text-4xl md:text-5xl font-bold text-center mb-4 animate-on-scroll opacity-0 transition-all duration-700 transform translate-y-10"
        >
          GitHub <span class="text-gradient">Activity</span>
        </h2>
        <p
          class="text-slate-400 text-center mb-14 animate-on-scroll opacity-0 transition-all duration-700 delay-100 transform translate-y-10"
        >
          Live from my GitHub profile: the last 12 months of commits
        </p>

        <!-- Stat tiles -->
        <div
          class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 animate-on-scroll opacity-0 transition-all duration-700 delay-200 transform translate-y-10"
        >
          <div class="stat-tile">
            <p class="stat-label">Contributions, last year</p>
            <p class="stat-value">
              <template v-if="status === 'ready'">{{ total.toLocaleString("en-US") }}</template>
              <span v-else class="skeleton w-20"></span>
            </p>
            <p class="stat-sub" v-if="status === 'ready'">across {{ stats.active }} active days</p>
          </div>
          <div class="stat-tile">
            <p class="stat-label">Longest streak</p>
            <p class="stat-value">
              <template v-if="status === 'ready'">{{ stats.longest }} <small>days</small></template>
              <span v-else class="skeleton w-16"></span>
            </p>
            <p class="stat-sub" v-if="status === 'ready'">current: {{ plural(stats.current, "day") }}</p>
          </div>
          <div class="stat-tile">
            <p class="stat-label">Busiest day</p>
            <p class="stat-value">
              <template v-if="status === 'ready' && stats.best"
                >{{ stats.best.count }} <small>commits</small></template
              >
              <span v-else class="skeleton w-16"></span>
            </p>
            <p class="stat-sub" v-if="status === 'ready' && stats.best">
              {{ fmtDate(stats.best.date) }}
            </p>
          </div>
          <div class="stat-tile">
            <p class="stat-label">Public repositories</p>
            <p class="stat-value">
              <template v-if="repos !== null">{{ repos }}</template>
              <span v-else class="skeleton w-12"></span>
            </p>
            <p class="stat-sub">@{{ githubUsername }}</p>
          </div>
        </div>

        <!-- Heatmap -->
        <div
          class="animate-on-scroll opacity-0 transition-all duration-700 delay-300 transform translate-y-10"
        >
          <div
            ref="wrap"
            class="relative bg-slate-900/60 rounded-xl border border-slate-700 p-5 hover:border-violet-500/40 transition-colors duration-300"
          >
            <div v-if="status === 'error'" class="py-10 text-center text-slate-400">
              Couldn't load the contribution graph right now.
              <a :href="profile.github" target="_blank" rel="noopener" class="text-cyan-400 hover:underline"
                >See it on GitHub →</a
              >
            </div>
            <div v-else-if="status === 'loading'" class="h-[118px] rounded-lg skeleton-block"></div>
            <template v-else>
              <div ref="scroller" class="overflow-x-auto pb-1" @mouseleave="tip = null" @scroll="tip = null">
                <svg
                  :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
                  :width="svgWidth"
                  :height="svgHeight"
                  class="block mx-auto min-w-[640px] w-full h-auto"
                  role="img"
                  :aria-label="`${total} GitHub contributions in the last year; longest streak ${stats.longest} days`"
                >
                  <text
                    v-for="m in monthLabels"
                    :key="m.x"
                    :x="m.x"
                    y="11"
                    class="fill-slate-400"
                    font-size="10"
                  >
                    {{ m.text }}
                  </text>
                  <text
                    v-for="(label, i) in ['Mon', 'Wed', 'Fri']"
                    :key="label"
                    x="0"
                    :y="TOP + (i * 2 + 1) * STEP + 9"
                    class="fill-slate-500"
                    font-size="9"
                  >
                    {{ label }}
                  </text>
                  <g v-for="(week, wi) in weeks" :key="wi">
                    <template v-for="(day, di) in week" :key="di">
                      <rect
                        v-if="day"
                        :x="LEFT + wi * STEP"
                        :y="TOP + di * STEP"
                        :width="CELL"
                        :height="CELL"
                        rx="2.5"
                        :fill="LEVEL_COLORS[day.level]"
                        class="cell"
                        @mouseenter="showTip($event, day)"
                      />
                    </template>
                  </g>
                </svg>
              </div>

              <div class="flex items-center justify-between mt-3 text-xs text-slate-400 flex-wrap gap-2">
                <a
                  :href="profile.github"
                  target="_blank"
                  rel="noopener"
                  class="hover:text-cyan-400 transition-colors"
                  >github.com/{{ githubUsername }}</a
                >
                <div class="flex items-center gap-1.5" aria-hidden="true">
                  <span>Less</span>
                  <span
                    v-for="c in LEVEL_COLORS"
                    :key="c"
                    class="w-[11px] h-[11px] rounded-[2.5px]"
                    :style="{ background: c }"
                  ></span>
                  <span>More</span>
                </div>
              </div>

              <!-- Tooltip -->
              <div
                v-if="tip"
                class="absolute z-10 -translate-x-1/2 -translate-y-full -mt-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-600 text-xs whitespace-nowrap pointer-events-none shadow-xl"
                :style="{ left: tip.x + 'px', top: tip.y - 6 + 'px' }"
              >
                <span class="font-bold text-slate-100"
                  >{{ tip.day.count || "No" }} contribution{{ tip.day.count === 1 ? "" : "s" }}</span
                >
                <span class="text-slate-400"> on {{ fmtDate(tip.day.date) }}</span>
              </div>

              <!-- Table view for screen readers -->
              <table class="sr-only">
                <caption>
                  GitHub contributions per month
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Contributions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="[month, count] in monthlyTotals" :key="month">
                    <td>{{ month }}</td>
                    <td>{{ count }}</td>
                  </tr>
                </tbody>
              </table>
            </template>
          </div>
        </div>

        <!-- Top languages + profile link -->
        <div
          class="grid md:grid-cols-2 gap-6 mt-6 animate-on-scroll opacity-0 transition-all duration-700 delay-400 transform translate-y-10"
        >
          <div
            v-if="!langsFailed"
            class="bg-slate-900/60 rounded-xl border border-slate-700 p-2 hover:border-purple-500/40 transition-colors duration-300 flex items-center justify-center"
          >
            <img
              :src="`https://github-readme-stats.vercel.app/api/top-langs/?username=${githubUsername}&layout=compact&theme=transparent&hide_border=true&title_color=a78bfa&text_color=94a3b8`"
              alt="Most used languages on GitHub"
              class="w-full max-w-md h-auto"
              loading="lazy"
              @error="langsFailed = true"
            />
          </div>
          <a
            :href="profile.github"
            target="_blank"
            rel="noopener"
            class="group rounded-xl border border-slate-700 bg-slate-900/60 p-8 flex flex-col justify-center gap-3 hover:border-cyan-500/50 hover:shadow-lg hover:shadow-cyan-500/10 transition-all duration-300"
            :class="langsFailed ? 'md:col-span-2' : ''"
          >
            <svg class="w-10 h-10 text-slate-300 group-hover:text-cyan-400 transition-colors" fill="currentColor" viewBox="0 0 24 24">
              <path
                d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"
              />
            </svg>
            <p class="text-xl font-bold text-slate-100">github.com/{{ githubUsername }}</p>
            <p class="text-slate-400 text-sm">
              Side projects, experiments, and the source code for this portfolio,
              including the 3D drive mode.
            </p>
            <span class="text-cyan-400 text-sm font-medium inline-flex items-center gap-1">
              View full profile
              <svg class="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </span>
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.animate-on-scroll.is-visible {
  opacity: 1 !important;
  transform: translateY(0) !important;
}
.stat-tile {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgb(51 65 85);
  border-radius: 0.75rem;
  padding: 1.1rem 1.25rem;
}
.stat-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgb(148 163 184);
  font-weight: 600;
}
.stat-value {
  font-size: 1.9rem;
  font-weight: 800;
  color: rgb(241 245 249);
  margin-top: 0.25rem;
  font-variant-numeric: tabular-nums;
  min-height: 2.6rem;
}
.stat-value small {
  font-size: 0.9rem;
  font-weight: 600;
  color: rgb(148 163 184);
}
.stat-sub {
  font-size: 0.8rem;
  color: rgb(100 116 139);
}
.cell {
  stroke: transparent;
  stroke-width: 2;
}
.cell:hover {
  stroke: #e2e8f0;
}
.skeleton {
  display: inline-block;
  height: 1.8rem;
  border-radius: 0.4rem;
  background: rgb(30 41 59);
  animation: pulse 1.5s ease-in-out infinite;
}
.skeleton-block {
  background: rgb(30 41 59);
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.5;
  }
}
</style>
