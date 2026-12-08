/*
 * Eigenständiger Debug-Adapter-Prozess (von VSCode via "runtime: node" gestartet).
 * Kommuniziert über stdin/stdout nach dem Debug Adapter Protocol.
 */
import { PicDebugSession } from './picDebugSession';

PicDebugSession.run(PicDebugSession);
