import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  build: {
    cssCodeSplit: false,
    lib: {
      cssFileName: 'style',
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      fileName: 'index',
      formats: ['es'],
    },
    rollupOptions: {
      external: ['ant-design-vue', 'vue'],
    },
  },
  plugins: [vue(), dts({ include: ['src'], insertTypesEntry: true })],
});
