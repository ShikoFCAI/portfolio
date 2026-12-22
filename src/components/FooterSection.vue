<script setup lang="ts">
import { useDriveMode } from "../composables/useDriveMode";
import { profile } from "../data/resume";

const currentYear = new Date().getFullYear();
const { open: openDrive } = useDriveMode();
</script>

<template>
  <footer class="py-8 bg-slate-950 relative">
    <div
      class="absolute top-0 left-0 w-full h-px"
      style="
        background: linear-gradient(
          to right,
          transparent,
          #06b6d4,
          #8b5cf6,
          #ec4899,
          transparent
        );
      "
    ></div>
    <div class="container mx-auto px-6">
      <div class="flex flex-col md:flex-row items-center justify-between gap-4 text-sm">
        <p class="text-slate-400 text-center md:text-left">
          © {{ currentYear }} {{ profile.name }}. Built with
          <span class="text-gradient-rainbow font-medium">Vue 3, TypeScript, Tailwind CSS &amp; Three.js</span>
        </p>
        <div class="flex items-center gap-5 text-slate-500">
          <a :href="profile.resumeUrl" target="_blank" class="hover:text-slate-200 transition-colors">Résumé</a>
          <a :href="profile.github" target="_blank" rel="noopener" class="hover:text-slate-200 transition-colors">GitHub</a>
          <a :href="profile.linkedin" target="_blank" rel="noopener" class="hover:text-slate-200 transition-colors">LinkedIn</a>
          <button
            class="hover:text-amber-300 transition-colors font-mono text-xs"
            title="Psst… this works anywhere on the page"
            @click="openDrive"
          >
            ↑↑↓↓←→←→BA
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>
