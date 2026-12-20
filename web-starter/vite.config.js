import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Plugin kecil: saat `npm run dev`, endpoint /api/generate-ui dijalankan
// langsung oleh Vite. Saat deploy ke Vercel, file api/generate-ui.js yang dipakai.
function devApi(env) {
  return {
    name: 'dev-api',
    configureServer(server) {
      Object.assign(process.env, env)
      server.middlewares.use('/api/generate-ui', async (req, res) => {
        const { handleGenerateUI } = await server.ssrLoadModule('/server/generate-ui.js')
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', async () => {
          const { status, json } = await handleGenerateUI(req.method, body)
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(json))
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  // Untuk GitHub Pages isi VITE_BASE=/nama-repo/ saat build
  base: process.env.VITE_BASE || '/',
  build: {
    chunkSizeWarningLimit: 1200,
    // Dua halaman: index.html (starter) dan kopi.html (contoh website lengkap)
    rollupOptions: { input: { main: 'index.html', kopi: 'kopi.html', mcp: 'mcp.html' } },
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react(), tailwindcss(), devApi(loadEnv(mode, process.cwd(), ''))],
}))
