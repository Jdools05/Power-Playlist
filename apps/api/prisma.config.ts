import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '../../.env') });

export default {
  datasource: {
    url: process.env.DATABASE_URL,
  },
};
