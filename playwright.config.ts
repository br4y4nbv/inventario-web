import { defineConfig, devices } from '@playwright/test';

const mvnw = process.platform === 'win32' ? 'mvnw.cmd' : './mvnw';

export default defineConfig({
  testDir: './e2e',
  // .e2e.ts y no .spec.ts: así 'ng test' (Vitest) nunca intenta ejecutarlas
  testMatch: '**/*.e2e.ts',
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Backend en modo dev: Spring Boot levanta PostgreSQL con Docker y crea el admin de desarrollo
      command: `${mvnw} spring-boot:run -Dspring-boot.run.profiles=dev`,
      cwd: '../inventario-api',
      url: 'http://localhost:8080/actuator/health',
      reuseExistingServer: true,
      timeout: 240_000,
    },
    {
      command: 'npm start',
      url: 'http://localhost:4200',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});