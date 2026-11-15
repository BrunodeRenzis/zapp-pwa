import { ref } from 'vue'

const visible = ref(false)
const message = ref('')

export function usePremiumGate() {
  function gate(msg: string) {
    message.value = msg
    visible.value = true
  }

  function close() {
    visible.value = false
  }

  return { visible, message, gate, close }
}
