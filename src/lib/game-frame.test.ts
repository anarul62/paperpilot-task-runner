import { describe, expect, it } from 'vitest';
import { externalGameFrame } from './game-frame';

describe('isolated external manual game frame', () => {
  it('allows external game scripts and its own storage without top navigation', () => {
    const frame = externalGameFrame('https://game.example/play', 'https://site.example');
    expect(frame?.url).toBe('https://game.example/play');
    expect(frame?.sandbox.split(' ')).toEqual(['allow-scripts', 'allow-forms', 'allow-popups', 'allow-same-origin']);
  });
  it.each(['https://site.example/game', 'https://www.site.example/', 'http://site.example:8080/'])('never grants script/storage access to the member host: %s', url => {
    expect(externalGameFrame(url, 'https://site.example')).toBeNull();
  });
  it.each(['javascript:alert(1)', 'data:text/html,test', 'https://user:pass@game.example/', '/game', 'not a URL'])('rejects unsafe frame targets: %s', url => {
    expect(externalGameFrame(url, 'https://site.example')).toBeNull();
  });
});