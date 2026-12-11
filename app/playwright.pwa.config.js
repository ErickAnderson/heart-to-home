import {defineConfig} from '@playwright/test';
export default defineConfig({outputDir:'../_internal_notes/e2e-pwa',testDir:'./e2e-pwa',timeout:90000,workers:1,use:{baseURL:process.env.E2E_URL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,screenshot:'only-on-failure',trace:'retain-on-failure'}});
