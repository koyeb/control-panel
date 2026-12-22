import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import tanstackRouter from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import { Plugin } from 'vite';
import preload from 'vite-plugin-preload';
import svgr from 'vite-plugin-svgr';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

dotenv.config();

export default defineConfig({
  plugins: [
    tsconfigPaths(),
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      routesDirectory: './src/routes',
      generatedRouteTree: './src/route-tree.generated.ts',
      tmpDir: 'node_modules/.tanstack',
    }),
    react(),
    tailwindcss(),
    svgr({
      svgrOptions: {
        ref: true,
        plugins: ['@svgr/plugin-svgo', '@svgr/plugin-jsx'],
        svgoConfig: {
          plugins: [
            {
              name: 'preset-default',
              params: {
                overrides: {
                  removeViewBox: false,
                  cleanupIds: false,
                },
              },
            },
            'prefixIds',
          ],
        },
      },
    }),
    preload(),
    outputFile({
      filePath: 'robots.txt',
      content() {
        const disallow = () => {
          if (process.env.VITE_ENVIRONMENT !== 'production') {
            return 'Disallow: /';
          }

          return `Disallow:`;
        };

        return ['User-agent: *', disallow(), ''].join('\n');
      },
    }),
    outputFile({
      filePath: 'version.txt',
      content: () => process.env.VITE_APP_VERSION ?? 'unknown',
    }),
    contentSecurityPolicy(),
    sentryVitePlugin({
      org: 'gokoyeb',
      project: 'kdx',
      authToken: process.env.SENTRY_AUTH_TOKEN,
      release: { name: process.env.VITE_APP_VERSION },
      silent: true,
      telemetry: false,
    }),
  ],
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          xterm: ['@xterm/xterm'],
          nivo: ['@nivo/line', '@nivo/bar'],
          analytics: ['@sentry/react', 'posthog-js'],
          'code-mirror': [
            '@uiw/codemirror-theme-github',
            '@uiw/react-codemirror',
          ],
          vendors: [
            '@floating-ui/react',
            'ansi_up',
            'downshift',
            'react-hook-form',
            'react-intl',
            'tldts',
            'unique-names-generator',
            'zod',
            'lodash-es',
          ],
        },
      },
    },
  },
  server: {
    port: 8000,
    proxy: {
      '/v1': process.env.PROXY_API_URL!,
    },
  },
  preview: {
    port: 3000,
  },
  test: {
    watch: false,
    environment: 'happy-dom',
    reporters: 'verbose',
    dir: 'src',
    restoreMocks: true,
    // node >= 25 defines its own localStorage global, which shadows happy-dom's
    execArgv: ['--no-experimental-webstorage'],
  },
});

type OutputFileOptions = {
  filePath: string;
  content: () => string;
};

function outputFile({ filePath, content }: OutputFileOptions): Plugin {
  let dist = '';

  return {
    name: 'outputFile',
    configResolved(config) {
      dist = path.resolve(config.root, config.build.outDir);
    },
    async writeBundle() {
      await fs.writeFile(path.join(dist, filePath), content());
    },
  };
}

function contentSecurityPolicy(): Plugin {
  return {
    name: 'contentSecurityPolicy',
    apply: 'build',
    // index.html is final once emitted: html transforms (such as preload's formatting) can rewrite inline scripts
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];

      // storybook builds its preview (iframe.html) with this config too
      if (html?.type !== 'asset' || typeof html.source !== 'string') {
        return;
      }

      const posthogApiHost = process.env.VITE_POSTHOG_API_HOST;

      const policy = {
        'default-src': ["'self'"],
        'script-src': [
          "'self'",
          // shiki runs its regular expression engine as a webassembly module
          "'wasm-unsafe-eval'",
          ...inlineScriptHashes(html.source),
          'https://js.stripe.com',
          'https://*.js.stripe.com',
          'https://app.intercom.io',
          'https://widget.intercom.io',
          'https://js.intercomcdn.com',
          'https://*.posthog.com',
          ...(posthogApiHost ? [new URL(posthogApiHost).origin] : []),
        ],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'font-src': ["'self'", 'data:', 'https:'],
        'media-src': ["'self'", 'https:'],
        'connect-src': ["'self'", 'https:', 'wss:', 'data:'],
        'frame-src': ['https:'],
        'worker-src': ["'self'", 'blob:'],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
      };

      const content = Object.entries(policy)
        .map(([directive, sources]) => [directive, ...sources].join(' '))
        .join('; ');

      const head = /<head(\s[^>]*)?>/;

      if (!head.test(html.source)) {
        throw new Error('Cannot add the content security policy: index.html has no <head> element');
      }

      html.source = html.source.replace(
        head,
        (tag) => `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${content}" />`,
      );
    },
  };
}

function inlineScriptHashes(html: string): string[] {
  return Array.from(html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g), ([, script = '']) => {
    // the html parser normalizes newlines before the browser hashes the script
    const hash = createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64');

    return `'sha256-${hash}'`;
  });
}
