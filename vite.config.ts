import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  clearScreen: false,
  build: {
    // Ensure compatibility with macOS 10.15 Catalina WKWebView (Safari 13-15) and Win7 WebView2 109
    target: ['safari13', 'chrome90'],
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        crowd: fileURLToPath(new URL('./crowd.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
});
