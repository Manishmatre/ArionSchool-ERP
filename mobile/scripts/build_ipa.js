/* global __dirname */
// Publishing requires an actual Apple-signed build. A Metro export is not an IPA.
const fs = require('node:fs');
const path = require('node:path');
const { expo } = require('../app.json');
const source = process.env.ARIONSCHOOL_SIGNED_IPA;
if (!source || !fs.existsSync(source) || !source.toLowerCase().endsWith('.ipa')) {
  console.error('Build and sign the iOS app with npm run build:ios, then set ARIONSCHOOL_SIGNED_IPA to that release.');
  process.exit(1);
}
const dist = path.resolve(__dirname, '../dist');
fs.mkdirSync(dist, { recursive: true });
const destination = path.join(dist, 'ArionSchool-ERP-v' + expo.version + '.ipa');
if (path.resolve(source) !== destination) fs.copyFileSync(source, destination);
console.log('Staged iOS installer', destination);
