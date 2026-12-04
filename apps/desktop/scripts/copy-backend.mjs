import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
const backendDistPath = join(repositoryRoot, 'apps/backend/dist');
const packagedBackendPath = join(repositoryRoot, 'apps/desktop/backend-dist');

await rm(packagedBackendPath, { recursive: true, force: true });
await cp(backendDistPath, packagedBackendPath, { recursive: true });
