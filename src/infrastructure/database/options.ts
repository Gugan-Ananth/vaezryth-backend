import { LinkedStudyHall1797465600000 } from './migrations/1797465600000-linked-study-hall.js';
import 'dotenv/config';
import type { DataSourceOptions } from 'typeorm';
import { StudyHallCore1797292800000 } from './migrations/1797292800000-study-hall-core.js';

export function databaseOptions(
  env: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  function required(key: string): string {
    const value = env[key];
    if (!value?.trim()) {
      throw new Error(
        `Missing ${key}. See .env.example for PostgreSQL configuration.`,
      );
    }
    return value;
  }

  const port = required('DB_PORT');
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error('DB_PORT must be an integer from 1 to 65535.');
  }

  return {
    type: 'postgres',
    host: required('DB_HOST'),
    port: Number(port),
    database: required('DB_NAME'),
    username: required('DB_USER'),
    password: required('DB_PASSWORD'),
    synchronize: false,
    migrationsRun: false,
    migrations: [StudyHallCore1797292800000, LinkedStudyHall1797465600000],
  };
}
