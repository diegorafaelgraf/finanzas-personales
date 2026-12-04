const { defineConfig } = require('prisma/config');
const path = require('node:path');

const prismaDirectory = path.resolve(process.cwd(), 'prisma');

module.exports = defineConfig({
  schema: path.join(prismaDirectory, 'schema.prisma'),
  migrations: {
    path: path.join(prismaDirectory, 'migrations'),
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
