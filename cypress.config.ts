
import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    viewportWidth: 1366,
    viewportHeight: 768,
    video: true,
    screenshotOnRunFailure: true,
  },

  env: {
    TEST_EMAIL: process.env.CYPRESS_TEST_EMAIL,
    TEST_PASSWORD: process.env.CYPRESS_TEST_PASSWORD,
  },
});

