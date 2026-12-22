import { ref } from "vue";

export interface ToastMessage {
  id: number;
  text: string;
}

const toasts = ref<ToastMessage[]>([]);
let nextId = 0;

export function useToast() {
  const show = (text: string, duration = 2200) => {
    const id = ++nextId;
    toasts.value.push({ id, text });
    setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id);
    }, duration);
  };
  return { toasts, show };
}
