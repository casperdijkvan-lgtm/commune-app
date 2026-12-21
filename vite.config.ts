import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' zodat de app werkt op https://<gebruiker>.github.io/commune-app/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
