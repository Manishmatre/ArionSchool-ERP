import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

// Keep retired installers out of production bundles and the development server.
const retiredInstaller = name => /\.(apk|ipa)$/i.test(name) && !/^ArionSchool-ERP-v[\d.]+\.(apk|ipa)$/i.test(path.basename(name))
const publicAssets = {
  name: 'arionschool-public-assets',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (retiredInstaller(req.url.split('?')[0])) {
        res.statusCode = 404
        return res.end()
      }
      next()
    })
  },
  writeBundle({ dir }) {
    fs.cpSync(path.resolve('public'), dir, { recursive: true, filter: name => !retiredInstaller(name) })
  }
}

export default defineConfig({
  plugins: [react(), publicAssets],
  build: { copyPublicDir: false },
  resolve: { dedupe: ['react', 'react-dom', 'react-icons'] },
  server: {
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../shared', import.meta.url))] },
    port: 3000,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true
      },
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
})
