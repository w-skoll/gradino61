import { defineConfig } from 'vite'

export default defineConfig({
  base: '/gradino61/',
  // la libreria 3D in un file suo: quando cambia il sito, il telefono non la riscarica
  build: { chunkSizeWarningLimit: 800, rollupOptions: { output: { manualChunks: id => (id.includes('node_modules/three') ? 'three' : undefined) } } },
})
