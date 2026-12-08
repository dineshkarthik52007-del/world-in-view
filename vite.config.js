
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteStaticCopy } from 'vite-plugin-static-copy'

const cesiumSource = 'node_modules/cesium/Build/Cesium'
const cesiumBase = 'cesium'

export default defineConfig({
  base: '/world-in-view/',

  define: {
    CESIUM_BASE_URL: JSON.stringify('/world-in-view/cesium/'),
  },

  plugins: [
    react(),

    viteStaticCopy({
      targets: [
        { src: `${cesiumSource}/Workers`, dest: cesiumBase },
        { src: `${cesiumSource}/ThirdParty`, dest: cesiumBase },
        { src: `${cesiumSource}/Assets`, dest: cesiumBase },
        { src: `${cesiumSource}/Widgets`, dest: cesiumBase },
      ],
    }),
  ],
})
