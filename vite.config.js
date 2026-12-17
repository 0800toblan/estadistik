import os from "node:os";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function getLanIpv4() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        candidates.push({ name: name.toLowerCase(), address: addr.address });
      }
    }
  }
  const preferred =
    candidates.find((c) => /wi-?fi|wlan|ethernet/i.test(c.name) && /^192\.168\./.test(c.address)) ||
    candidates.find((c) => /^192\.168\./.test(c.address)) ||
    candidates.find((c) => /^10\./.test(c.address)) ||
    candidates[0];
  return preferred ? preferred.address : "";
}

function lanOriginPlugin(port) {
  return {
    name: "estadistik-lan-origin",
    configureServer(server) {
      server.middlewares.use("/__lan-origin", (_req, res) => {
        const ip = getLanIpv4();
        const origin = ip ? `http://${ip}:${port}` : "";
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify({ origin }));
      });
    },
  };
}

export default defineConfig(({ command }) => {
  const port = 5174;
  const lanIp = command === "serve" ? getLanIpv4() : "";
  const devLanOrigin = lanIp ? `http://${lanIp}:${port}` : "";

  return {
    plugins: [react(), tailwindcss(), lanOriginPlugin(port)],
    define: {
      "import.meta.env.VITE_DEV_LAN_ORIGIN": JSON.stringify(devLanOrigin),
    },
    server: {
      host: true,
      port,
      strictPort: true,
    },
  };
});
