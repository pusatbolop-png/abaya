import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // Pustaka jarang berubah: dipisah agar tidak diunduh ulang setiap aplikasi diperbarui.
        // Ikon dijadikan satu berkas, bukan puluhan permintaan kecil.
        manualChunks(id) {
          if (id.includes('node_modules/lucide-react')) return 'ikon';
          if (/node_modules\/(react|react-dom|scheduler|react-router|cookie|set-cookie-parser)\//.test(id)) return 'pustaka';
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080' },
  },
});
