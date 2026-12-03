import { defineConfig } from 'vite';

// base './' ضروري ليعمل المشروع داخل تطبيق Capacitor (ملفات محلية)
export default defineConfig({
  base: './',
  build: { target: 'es2020', outDir: 'dist', sourcemap: false }
});
