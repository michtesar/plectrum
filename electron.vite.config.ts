import fs from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { alphaTab } from '@coderline/alphatab-vite';
import type { Plugin } from 'vite';

function copyBravuraFontsPlugin(): Plugin {
  const fontSrcDir = resolve(__dirname, 'node_modules/@coderline/alphatab/dist/font');
  const fontFiles = ['Bravura.woff2', 'Bravura.woff', 'Bravura.otf', 'Bravura-OFL.txt'];
  const outFontDir = resolve(__dirname, 'out/renderer/font');

  return {
    name: 'plectrum-copy-bravura-fonts',
    closeBundle() {
      fs.mkdirSync(outFontDir, { recursive: true });
      for (const file of fontFiles) {
        const src = resolve(fontSrcDir, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, resolve(outFontDir, file));
        }
      }
    },
    configureServer(server) {
      server.middlewares.use('/font', (req, res, next) => {
        const name = (req.url ?? '').replace(/^\/+/, '');
        if (!fontFiles.includes(name)) {
          next();
          return;
        }
        const filePath = resolve(fontSrcDir, name);
        if (!fs.existsSync(filePath)) {
          next();
          return;
        }
        res.setHeader(
          'Content-Type',
          name.endsWith('.woff2')
            ? 'font/woff2'
            : name.endsWith('.woff')
              ? 'font/woff'
              : name.endsWith('.otf')
                ? 'font/otf'
                : 'text/plain; charset=utf-8',
        );
        fs.createReadStream(filePath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/main/index.ts'),
        },
      },
    },
  },
  preload: {
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/preload/index.ts'),
        },
        output: {
          format: 'cjs',
          entryFileNames: '[name].cjs',
        },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/renderer/index.html'),
        },
      },
    },
    plugins: [
      react(),
      alphaTab({
        assetOutputDir: false,
      }),
      copyBravuraFontsPlugin(),
    ],
  },
});
