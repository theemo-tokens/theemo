import { svelte } from '@sveltejs/vite-plugin-svelte'
import { theemo } from '@theemo/vite';
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    svelte(),
    theemo({defaultTheme: 'ocean'})
  ],
})
