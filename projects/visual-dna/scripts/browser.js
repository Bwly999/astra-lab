'use strict';
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const base = path.resolve(__dirname, '..');
const launch = () =>
  chromium.launch({
    executablePath: process.env.VISUAL_DNA_CHROME ? path.resolve(process.env.VISUAL_DNA_CHROME) : undefined,
    args: ['--disable-dev-shm-usage', '--disable-gpu'],
  });
const projectURL = (name = 'index.html') => pathToFileURL(path.resolve(base, name)).href;
module.exports = { launch, projectURL };
