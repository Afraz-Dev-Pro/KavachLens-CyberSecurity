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
  preview: {
    headers: {
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
    modulePreload: {
      resolveDependencies(filename, deps) {
        if (filename.includes('ThreatScene')) {
          return deps;
        }
        return deps.filter(
          (dep) =>
            !dep.includes('three-core') &&
            !dep.includes('r3f-drei') &&
            !dep.includes('ThreatScene')
        );
      },
    },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|lucide-react)[\\/]/,
              priority: 30,
              minSize: 0,
            },
            {
              name: 'three-core',
              test: /[\\/]node_modules[\\/](three|three-stdlib|troika-[^\\/]+|@monogrid)[\\/]/,
              priority: 20,
              minSize: 0,
            },
            {
              name: 'r3f-drei',
              test: /[\\/]node_modules[\\/](@react-three|react-reconciler|its-fine|react-use-measure|suspend-react|zustand|camera-controls|maath|meshline)[\\/]/,
              priority: 15,
              minSize: 0,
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
