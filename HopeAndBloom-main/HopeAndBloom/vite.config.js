import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  publicDir: '../images',
  server: {
    proxy: {
      '/api': 'http://localhost:3001'
    }
  }
});
