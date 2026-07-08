import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    target: 'es2020',
    platform: 'browser',
  },
  {
    entry: { 'attribution-sdk': 'src/snippetEntry.ts' },
    format: ['iife'],
    globalName: 'AttributionSDKBundle',
    minify: true,
    sourcemap: true,
    clean: false,
    target: 'es2018',
    platform: 'browser',
  },
]);
