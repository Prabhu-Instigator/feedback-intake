// Lambda entry used by the CDK stack (infra/). Not exercised locally.
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import serverlessExpress from '@vendia/serverless-express';
import { AppModule } from './app.module';

let cached: any;
export const handler = async (event: any, context: any, cb: any) => {
  if (!cached) {
    const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
    app.setGlobalPrefix('api');
    await app.init();
    cached = serverlessExpress({ app: app.getHttpAdapter().getInstance() });
  }
  return cached(event, context, cb);
};
