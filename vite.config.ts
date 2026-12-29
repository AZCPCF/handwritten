import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'pdf', test: /node_modules\/(pdf-lib|@pdf-lib|pako)\// }] } },
    },
  },
  test: { environment: 'node' },
})
