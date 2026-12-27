import assert from 'node:assert/strict';
import test from 'node:test';

import { isLocalServerUrl } from './serverUrl';

test('isLocalServerUrl distingue server locali da server online', () => {
  for (const url of [
    '',
    'http://localhost:8787',
    'http://127.0.0.1:8787',
    'http://10.0.2.2:8787',
    'http://192.168.1.138:8787',
    'http://10.97.37.35:8787',
    'http://172.16.0.5:8787',
    'http://172.31.255.1:8787',
    'http://192.168.1.138:8787/',
    'http://mio-pc.local:8787',
    'localhost:8787',
    '[::1]:8787',
  ]) {
    assert.equal(isLocalServerUrl(url), true, `atteso locale: ${url}`);
  }
  for (const url of [
    'https://bussola.onrender.com',
    'https://bussola-server.fly.dev/',
    'http://8.8.8.8:8787',
    'http://172.32.0.1:8787',
    'https://api.example.com/bussola',
  ]) {
    assert.equal(isLocalServerUrl(url), false, `atteso online: ${url}`);
  }
});
