import { defineConfig } from 'astro/config';
export default defineConfig({prefetch:{prefetchAll:true,defaultStrategy:'hover'},output:'static',compressHTML:true,build:{inlineStylesheets:'auto'}});
