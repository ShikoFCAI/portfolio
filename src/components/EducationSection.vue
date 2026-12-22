<script setup lang="ts">
import { useScrollAnimation } from "../composables/useScrollAnimation";
import { certifications, education, languages } from "../data/resume";

useScrollAnimation();
</script>

<template>
  <section id="education" class="py-20 bg-slate-900">
    <div class="container mx-auto px-6">
      <div class="max-w-6xl mx-auto">
        <h2
          class="text-4xl md:text-5xl font-bold text-center mb-4 animate-on-scroll opacity-0 transition-all duration-700 transform translate-y-10"
        >
          Education &amp; <span class="text-gradient-sky">Credentials</span>
        </h2>
        <p
          class="text-slate-400 text-center mb-16 animate-on-scroll opacity-0 transition-all duration-700 delay-100 transform translate-y-10"
        >
          A computer science foundation, kept sharp with certifications
        </p>

        <div class="grid lg:grid-cols-5 gap-6">
          <!-- Degree -->
          <div
            class="lg:col-span-3 animate-on-scroll opacity-0 transition-all duration-700 transform translate-y-10"
            style="transition-delay: 200ms"
          >
            <div
              class="relative h-full rounded-2xl p-8 border border-slate-700 bg-slate-800/50 overflow-hidden gradient-border-animated hover:border-sky-500/50 transition-colors duration-300"
            >
              <div class="absolute right-0 top-0 w-40 h-40 rounded-full bg-sky-500/10 blur-3xl pointer-events-none"></div>
              <div class="relative flex items-start gap-5">
                <div class="shrink-0 p-4 rounded-xl bg-sky-500/10 border border-sky-500/30">
                  <svg class="w-8 h-8 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l9-5-9-5-9 5 9 5z" />
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l6.16-3.422A12.083 12.083 0 0118.5 20.5 11.952 11.952 0 0012 18c-2.4 0-4.6.7-6.5 1.9a12.08 12.08 0 01.34-9.32L12 14z" />
                  </svg>
                </div>
                <div>
                  <span
                    class="inline-block text-xs font-medium text-sky-400 bg-sky-500/10 px-2.5 py-1 rounded-full border border-sky-500/30 mb-3"
                    >{{ education.period }}</span
                  >
                  <h3 class="text-2xl md:text-3xl font-bold text-slate-100">{{ education.school }}</h3>
                  <p class="text-lg text-sky-300 mt-1">{{ education.faculty }}</p>
                  <p class="text-slate-400 mt-1">{{ education.degree }}</p>
                </div>
              </div>

              <!-- Languages -->
              <div class="relative mt-8 pt-6 border-t border-slate-700/70">
                <p class="text-sm uppercase tracking-wider text-slate-500 font-semibold mb-4">Languages</p>
                <div class="grid sm:grid-cols-3 gap-4">
                  <div v-for="lang in languages" :key="lang.name">
                    <div class="flex items-baseline justify-between mb-1.5">
                      <span class="font-semibold text-slate-200">{{ lang.name }}</span>
                    </div>
                    <div class="h-1.5 rounded-full bg-slate-700 overflow-hidden">
                      <div
                        class="h-full rounded-full bg-linear-to-r from-sky-400 to-indigo-400"
                        :style="{ width: lang.score + '%' }"
                      ></div>
                    </div>
                    <p class="text-xs text-slate-400 mt-1.5">{{ lang.level }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Certifications -->
          <div class="lg:col-span-2 flex flex-col gap-6">
            <a
              v-for="(cert, i) in certifications"
              :key="cert.name"
              :href="cert.link"
              target="_blank"
              rel="noopener"
              class="group flex-1 animate-on-scroll opacity-0 transition-all duration-700 transform translate-y-10"
              :style="{ transitionDelay: `${(i + 3) * 100}ms` }"
            >
              <div
                class="h-full rounded-2xl p-6 border border-slate-700 bg-slate-800/50 hover:border-sky-500/50 hover:shadow-xl hover:shadow-sky-500/10 transition-all duration-300 flex items-start gap-4"
              >
                <div class="shrink-0 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <svg class="w-6 h-6 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                </div>
                <div class="min-w-0">
                  <p class="text-xs uppercase tracking-wider text-slate-500 font-semibold">{{ cert.issuer }}</p>
                  <h3 class="text-lg font-bold text-slate-100 group-hover:text-sky-300 transition-colors">
                    {{ cert.name }}
                  </h3>
                  <p class="text-slate-400 text-sm">{{ cert.detail }}</p>
                  <p class="text-sky-400 text-sm font-medium mt-3 inline-flex items-center gap-1">
                    View certificate
                    <svg class="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </p>
                </div>
              </div>
            </a>
          </div>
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
</style>
