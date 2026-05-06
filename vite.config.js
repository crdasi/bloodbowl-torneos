import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Si publicas en GitHub Pages como https://usuario.github.io/nombre-repo/
// cambia base a '/nombre-repo/'.
export default defineConfig({
  plugins: [react()],
  base: '/bloodbowl-torneos/'
})
