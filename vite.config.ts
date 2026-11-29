// Vite build / dev config only. The Vitest config lives in vitest.config.ts
// alongside this file — keeping them split avoids a type clash between Vite
// at the top level and the copy of Vite that vitest bundles internally.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Libraries every page needs go in their own long lived chunks, so a
        // deploy that only changes our code does not make shoppers download
        // React again. Page code is split separately by the lazy routes.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          data: ['@tanstack/react-query', 'axios', 'zustand'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
        },
      },
    },
  },
})
