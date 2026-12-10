import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e-import',timeout:120000,workers:1,retries:0,expect:{timeout:10000},use:{baseURL:process.env.E2E_URL||'http://127.0.0.1:5175',viewport:{width:390,height:844},isMobile:true,hasTouch:true,screenshot:'only-on-failure',trace:'retain-on-failure'}});
