import 'dotenv/config';
import { buildConfig } from './config-core.mjs';

export const config = buildConfig(process.env);
