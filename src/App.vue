<script setup lang="ts">
import { defineAsyncComponent, onMounted, onUnmounted } from "vue";
import HeroSection from "./components/HeroSection.vue";
import ExperienceSection from "./components/ExperienceSection.vue";
import ProjectsSection from "./components/ProjectsSection.vue";
import SkillsSection from "./components/SkillsSection.vue";
import EducationSection from "./components/EducationSection.vue";
import ContactSection from "./components/ContactSection.vue";
import FooterSection from "./components/FooterSection.vue";
import GitHubStats from "./components/GitHubStats.vue";
import ScrollProgress from "./components/ScrollProgress.vue";
import FloatingNav from "./components/FloatingNav.vue";
import ToastHost from "./components/ToastHost.vue";
import DriveLoading from "./components/drive/DriveLoading.vue";
import { useDriveMode } from "./composables/useDriveMode";

// Three.js + the game only download when someone actually opens Drive Mode.
const DriveMode = defineAsyncComponent({
  loader: () => import("./components/drive/DriveMode.vue"),
  loadingComponent: DriveLoading,
  delay: 0,
});

const { isOpen, open, close } = useDriveMode();

// ↑ ↑ ↓ ↓ ← → ← → B A
const konami = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];
let progress = 0;
function onKey(e: KeyboardEvent) {
  if (isOpen.value) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  progress = key === konami[progress] ? progress + 1 : key === konami[0] ? 1 : 0;
  if (progress === konami.length) {
    progress = 0;
    open();
  }
}

onMounted(() => {
  window.addEventListener("keydown", onKey);
  if (new URLSearchParams(location.search).has("drive")) open();
});
onUnmounted(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <div class="min-h-screen">
    <ScrollProgress />
    <FloatingNav />
    <HeroSection />
    <ExperienceSection />
    <ProjectsSection />
    <SkillsSection />
    <EducationSection />
    <GitHubStats />
    <ContactSection />
    <FooterSection />
    <ToastHost />
    <DriveMode v-if="isOpen" @close="close" />
  </div>
</template>
