import { ref } from "vue";

// Shared, app-wide state for the 3D "Drive Mode" overlay.
const isOpen = ref(false);

export function useDriveMode() {
  const open = () => {
    isOpen.value = true;
  };
  const close = () => {
    isOpen.value = false;
  };
  return { isOpen, open, close };
}
