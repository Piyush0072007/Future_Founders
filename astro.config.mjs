import { defineConfig } from 'astro/config';
import { site, base } from './src/config/deployment.mjs';

export default defineConfig({
  site,
  base,
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover'
  },
  output: 'static',
  compressHTML: true,
  build: {
    inlineStylesheets: 'auto'
  }
});
