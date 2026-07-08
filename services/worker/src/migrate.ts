import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runner as migrationRunner } from 'node-pg-migrate';
import { config } from './config.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');

const main = async (): Promise<void> => {
  const direction = process.argv[2] === 'down' ? 'down' : 'up';
  await migrationRunner({
    databaseUrl: config.databaseUrl,
    dir,
    direction,
    migrationsTable: 'pgmigrations',
    count: direction === 'down' ? 1 : Infinity,
  });
  process.stdout.write(`migrations ${direction} complete\n`);
  process.exit(0);
};

void main();
