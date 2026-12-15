import { databaseOptions } from './options.js';

const env = {
  DB_HOST: '127.0.0.1',
  DB_PORT: '5433',
  DB_USER: 'role',
  DB_PASSWORD: ' test # password ',
  DB_NAME: 'study_test',
};

describe('databaseOptions', () => {
  it('shares explicit connection settings without changing the schema at startup', () => {
    expect(databaseOptions(env)).toMatchObject({
      type: 'postgres',
      host: env.DB_HOST,
      port: 5433,
      username: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
      synchronize: false,
      migrationsRun: false,
    });
  });

  it.each(Object.keys(env))('rejects blank %s', (key) => {
    expect(() => databaseOptions({ ...env, [key]: ' ' })).toThrow(key);
  });

  it.each(['0', '-1', '1.5', '5432x', '65536'])(
    'rejects port %s',
    (DB_PORT) => {
      expect(() => databaseOptions({ ...env, DB_PORT })).toThrow('DB_PORT');
    },
  );
});
