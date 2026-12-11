import {defineConfig} from '@playwright/test';
export default defineConfig({outputDir:'../_internal_notes/e2e-backend',testDir:'./e2e-backend',timeout:90000,workers:1,use:{baseURL:process.env.E2E_URL||'http://127.0.0.1:5175',viewport:{width:390,height:844},isMobile:true,hasTouch:true,screenshot:'only-on-failure',trace:'retain-on-failure'}});
