import { writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createServer, type Plugin } from 'vite';

import { FIXTURE_FILE } from './fixture';

/** The app's test helpers are CommonJS-minded (Jest) and read `__dirname`: give each module its own. */
const dirnameOfEachModule: Plugin = {
  name: 'dirname-of-each-module',
  transform(code, id) {
    if (!code.includes('__dirname')) return null;
    return `const __dirname = ${JSON.stringify(dirname(id))};\n${code}`;
  },
};

/**
 * Builds the invented phone copy with the app's own code (migrations, seed, test fixtures),
 * loaded through Vite so the aliases of the site resolve as in the tests.
 */
export default async function globalSetup(): Promise<void> {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    plugins: [dirnameOfEachModule],
    logLevel: 'error',
  });
  try {
    const { fixtureCopy } = (await server.ssrLoadModule('/test/fixtureCopy.ts')) as {
      fixtureCopy: (identity: string) => Uint8Array;
    };
    writeFileSync(FIXTURE_FILE, fixtureCopy('e2e-phone'));
  } finally {
    await server.close();
  }
}
