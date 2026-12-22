<script setup lang="ts">
import { useScrollAnimation } from "../composables/useScrollAnimation";

useScrollAnimation();

import { skillCategories } from "../data/resume";
</script>

<template>
  <section id="skills" class="py-20 bg-slate-800/50">
    <div class="container mx-auto px-6">
      <div class="max-w-6xl mx-auto">
        <h2
          class="text-4xl md:text-5xl font-bold text-center mb-4 animate-on-scroll opacity-0 transition-all duration-700 transform translate-y-10"
        >
          Technical <span class="text-gradient-amber">Skills</span>
        </h2>
        <p
          class="text-slate-400 text-center mb-16 animate-on-scroll opacity-0 transition-all duration-700 delay-100 transform translate-y-10"
        >
          The tools I use to ship fast, maintainable frontends
        </p>

        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div
            v-for="(category, index) in skillCategories"
            :key="index"
            class="animate-on-scroll opacity-0 transition-all duration-700 transform translate-y-10"
            :style="{ transitionDelay: `${(index + 2) * 100}ms` }"
          >
            <div
              class="bg-slate-900/50 rounded-xl p-6 border border-slate-700 hover:border-amber-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-amber-500/10 gradient-border-animated"
            >
              <h3 class="text-xl font-bold text-amber-400 mb-4">
                {{ category.title }}
              </h3>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="(skill, si) in category.skills"
                  :key="skill.name"
                  class="inline-flex items-center gap-2 px-3 py-2 bg-slate-800 text-slate-300 rounded-lg text-sm hover:bg-amber-500/20 hover:text-amber-300 transition-all duration-300"
                  :style="{
                    animation: `float 3s ease-in-out ${si * 0.3}s infinite`,
                  }"
                >
                  <img
                    v-if="skill.icon"
                    :src="skill.icon"
                    alt=""
                    loading="lazy"
                    class="w-4 h-4"
                  />
                  <span
                    v-else
                    class="w-2 h-2 rounded-full"
                    :style="{ background: skill.color }"
                  ></span>
                  {{ skill.name }}
                </span>
              </div>
            </div>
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
