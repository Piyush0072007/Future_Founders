import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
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