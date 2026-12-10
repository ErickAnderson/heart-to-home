import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e-hosted',timeout:120000,workers:1,retries:0,use:{baseURL:process.env.E2E_URL||'http://127.0.0.1:5176',viewport:{width:390,height:844},isMobile:true,hasTouch:true,screenshot:'only-on-failure',trace:'retain-on-failure'}});
