import 'dotenv/config';
import { createObserveModule } from '@nestjs/observe';
const { ObserveModule, ObserveInstrument } = createObserveModule();
export { ObserveInstrument };
export const observe = ObserveModule.forRoot({
  appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
  appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
  serviceId: 'vaezryth-backend',
});
