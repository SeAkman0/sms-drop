import { readFileSync } from 'fs';
import { join } from 'path';

import {
  CONSENT_CHECKBOXES,
  CONSENT_DATE,
  CONSENT_SECTIONS,
  CONSENT_TITLE,
  CONSENT_VERSION,
} from '../../legal/consent';

// Repo kökündeki TERMS.md, uygulamadaki metnin herkese açık kopyasıdır.
const terms = readFileSync(join(__dirname, '../../../../TERMS.md'), 'utf8');

describe('TERMS.md', () => {
  it('başlığı, sürümü ve tarihi içerir', () => {
    expect(terms).toContain(CONSENT_TITLE);
    expect(terms).toContain(`Sürüm ${CONSENT_VERSION} · ${CONSENT_DATE}`);
  });

  it.each(CONSENT_SECTIONS.map((section) => [section.title, section]))(
    '"%s" bölümü uygulamadaki metinle aynı',
    (_title, section) => {
      expect(terms).toContain(`## ${section.title}`);
      if (section.intro) expect(terms).toContain(section.intro);
      for (const row of section.table ?? []) {
        expect(terms).toContain(`| ${row.name} | ${row.basis} | ${row.value} |`);
      }
      for (const item of section.items) expect(terms).toContain(`- ${item}`);
    }
  );

  it('onay kutularını içerir', () => {
    for (const box of CONSENT_CHECKBOXES) expect(terms).toContain(`- [ ] ${box}`);
  });
});
