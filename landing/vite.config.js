import { marketing } from '../shared/marketing/vite.mjs';
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [marketing(), react()],
  resolve: { dedupe: ['react', 'react-dom', 'react-icons'] },
  server: { proxy: { '/api': 'http://localhost:5000' },
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../shared', import.meta.url))] },
    port: 3001,
    open: false
  }
});
