import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Where the global setup writes the invented phone copy for the tests. */
export const FIXTURE_FILE = join(tmpdir(), 'fit-track-web-e2e-phone.db');
