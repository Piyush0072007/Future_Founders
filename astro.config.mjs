import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { site, base } from './src/config/deployment.mjs';

export default defineConfig({
  site,
  base,
  integrations: [react()],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover'
  },
  output: 'static',
  compressHTML: true,
  build: {
    inlineStylesheets: 'auto'
  },
  devToolbar: {
    enabled: false
  }
});
