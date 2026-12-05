import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({plugins:[react(),tailwind()],publicDir:false,server:{fs:{allow:['..']},proxy:{'/api':{target:'http://127.0.0.1:8000',ws:true}}},build:{outDir:'dist'}});
