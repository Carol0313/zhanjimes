import path from "path"
import { spawn, type ChildProcess } from "child_process"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { VitePWA } from "vite-plugin-pwa"
import { inspectAttr } from 'kimi-plugin-inspect-react'

// 开发预览时自动拉起后端（mes-server），无论 dev server 以何种方式启动
let backend: ChildProcess | null = null
function mesBackendPlugin(): Plugin {
  return {
    name: 'mes-backend-launcher',
    configureServer() {
      if (backend) return
      const serverDir = path.resolve(__dirname, '../mes-server')
      backend = spawn(process.execPath, ['--env-file=.env', 'src/index.js'], {
        cwd: serverDir,
        stdio: 'inherit',
      })
      backend.on('error', (e) => console.error('[mes-backend] 启动失败:', e.message))
      const kill = () => { backend?.kill() }
      process.on('exit', kill)
      process.on('SIGINT', () => { kill(); process.exit(0) })
      process.on('SIGTERM', () => { kill(); process.exit(0) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    inspectAttr(),
    react(),
    mesBackendPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: '展吉包装MES',
        short_name: '展吉MES',
        description: '展吉包装生产协同系统：订单全流程流转、采购收料、每单成本管理',
        lang: 'zh-CN',
        theme_color: '#1d4ed8',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  server: {
    port: 7100,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8300',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:8300',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
