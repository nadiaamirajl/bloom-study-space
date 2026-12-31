// Vercel's Express entry point: export the app without opening a port.
import express from 'express';
import { createRuntime } from './server/runtime.mjs';
import { config } from './server/config.mjs';

const {app} = createRuntime(express(),config);
export default app;
