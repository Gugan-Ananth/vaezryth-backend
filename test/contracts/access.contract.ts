import { base, errorCode, id, useApi } from './fixture.js';
import { routes } from './routes.js';
const { raw } = useApi();

describe.each(routes)('%s', (route) => {
  const [verb, template] = route.split(' ');
  const method = verb.toLowerCase() as 'get' | 'post' | 'patch' | 'put';
  const path = base + template.replace(/:\w+/, id());
  it.each(['missing', 'invalid'])(
    'rejects a %s bearer before body validation',
    async (kind) => {
      const req = raw()[method](path);
      if (kind === 'invalid')
        req.set('Authorization', 'Bearer invalid-test-session');
      await req.expect(401).expect(errorCode('UNAUTHENTICATED'));
    },
  );
});
