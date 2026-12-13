import path from 'path';
import { defineConfig } from 'vitest/config';

const testDbPath = path.resolve(__dirname, 'prisma/test.db').replace(/\\/g, '/');

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: `file:${testDbPath}`,
      JWT_SECRET: 'test-secret',
    },
  },
});
