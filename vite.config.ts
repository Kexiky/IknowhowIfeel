import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error local JS middleware module
import { handleApiRequest } from './storage.mjs';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'msc-local-storage-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url && req.url.startsWith('/api/')) {
            handleApiRequest(req, res);
            return;
          }
          next();
        });
      },
    },
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
});
