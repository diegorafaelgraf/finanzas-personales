const resourcesPath = process.env.FINANZAS_RESOURCES_PATH;
if (!resourcesPath) {
  throw new Error('FINANZAS_RESOURCES_PATH is required to run migrations');
}

process.chdir(resourcesPath);

const prismaCliPath = require.resolve('prisma/build/index.js');
process.argv[1] = prismaCliPath;
require(prismaCliPath);
