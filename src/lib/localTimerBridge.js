// Puente opcional en el navegador hacia KORFBALL TIMER local (ws://localhost:3000/ws).
// No modifica KORFBALL TIMER: simplemente espeja los comandos de la planilla cuando
// el usuario conecta el puente local con el PIN del servidor.

export function mapearComandoATimerLocal(command, payload = {}) {
  switch (command) {
    case "PLAY":
      return { type: "PLAY" };
    case "PAUSE":
      return { type: "PAUSE" };
    case "RESET_STAGE":
      return { type: "RESET_STAGE" };
    case "SET_STAGE":
      return payload?.stage ? { type: "SET_STAGE", stage: payload.stage } : null;
    case "START_TIMEOUT":
      return { type: "START_TIMEOUT" };
    case "CANCEL_TIMEOUT":
      return { type: "CANCEL_TIMEOUT" };
    case "ADD_SECONDS": {
      const delta = Number(payload?.delta) || 0;
      if (delta === 60) return { type: "ADD_MINUTES", minutes: 1 };
      if (delta === 300) return { type: "ADD_MINUTES", minutes: 5 };
      if (delta === 600) return { type: "ADD_MINUTES", minutes: 10 };
      return null;
    }
    default:
      return null;
  }
}
