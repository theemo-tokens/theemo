import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { theemoPlugin, theemoSveltekit } from '@theemo/svelte/kit';

export default defineConfig({
  plugins: [
    sveltekit(theemoSveltekit()),
    theemoPlugin({
      defaultTheme: 'ocean'
    })
  ]
});
