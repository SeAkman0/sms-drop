import { readFileSync } from 'fs';
import { join } from 'path';

import { RATE_LIMITS } from '../../legal/consent';

type RateLimitBinding = {
  name: string;
  simple: { limit: number; period: number };
};

/** JSONC → JSON: dizgelerin dışındaki // ve /* *\/ yorumlarını ve sondaki virgülleri atar. */
function stripJsonc(source: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (inString) {
      out += char;
      if (char === '\\') out += source[++i];
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
      out += char;
    } else if (char === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      out += '\n';
    } else if (char === '/' && source[i + 1] === '*') {
      i = source.indexOf('*/', i + 2) + 1;
    } else {
      out += char;
    }
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

const wrangler = JSON.parse(
  stripJsonc(readFileSync(join(__dirname, '../../../../worker/wrangler.jsonc'), 'utf8'))
) as { ratelimits?: RateLimitBinding[] };

describe('RATE_LIMITS', () => {
  it.each(Object.entries(RATE_LIMITS))(
    '%s, worker/wrangler.jsonc ile aynı (dakikalık)',
    (name, limit) => {
      const binding = wrangler.ratelimits?.find((b) => b.name === name);
      expect(binding).toBeDefined();
      expect(binding?.simple.limit).toBe(limit);
      // Metin "Dakikada …" diyor.
      expect(binding?.simple.period).toBe(60);
    }
  );
});
