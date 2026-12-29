import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Allows Vite HMR and React Fast Refresh inline preamble during `vite dev`
 * while preserving the strict `connect-src 'none'` CSP in `index.html` and `dist/`.
 */
function devServerCspPlugin(): Plugin {
  return {
    name: 'kavachlens-dev-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(
        "script-src 'self';",
        "script-src 'self' 'unsafe-inline';"
      ).replace(
        "connect-src 'none';",
        "connect-src 'self' ws://localhost:* ws://127.0.0.1:*;"
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devServerCspPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-core',
              test: /node_modules[\\/]three[\\/]/,
              priority: 20,
            },
            {
              name: 'r3f-drei',
              test: /node_modules[\\/]@react-three[\\/]/,
              priority: 15,
            },
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler|lucide-react)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
