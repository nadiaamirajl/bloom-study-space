// Vercel's Express entry point: export the app without opening a port.
import express from 'express';
import { createRuntime } from './server/runtime.mjs';

const {app} = createRuntime(express());
export default app;
