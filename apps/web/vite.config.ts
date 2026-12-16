import { defineConfig } from "vite";

// Keep vendor modules cacheable independently of the scene and controls.
export default defineConfig({
  server: {
    host: "127.0.0.1",
    proxy: {
      "/api": "http://127.0.0.1:3000",
      "/ws/v1": { target: "ws://127.0.0.1:3000", ws: true },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "three-core",
              test: /[\\/]three[\\/]build[\\/]three\.core\.js$/,
            },
            {
              name: "three-webgl",
              test: /[\\/]three[\\/]build[\\/]three\.module\.js$/,
            },
          ],
        },
      },
    },
  },
});
