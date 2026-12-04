import { existsSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const frontendDistPath = process.env.FINANZAS_FRONTEND_DIST;

  if (frontendDistPath) {
    if (!existsSync(join(frontendDistPath, 'index.html'))) {
      throw new Error(`Frontend build not found at ${frontendDistPath}`);
    }

    app.setGlobalPrefix('api');
    app.useStaticAssets(frontendDistPath);
  }

  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid backend port: ${process.env.PORT}`);
  }

  await app.listen(port, '127.0.0.1');

  const address = app.getHttpServer().address() as AddressInfo | string | null;
  if (!address || typeof address === 'string') {
    throw new Error('Backend did not bind to a TCP port');
  }

  process.stdout.write(`FINANZAS_BACKEND_READY:${address.port}\n`);
}

void bootstrap().catch((error: unknown) => {
  console.error('Failed to start backend', error);
  process.exitCode = 1;
});
