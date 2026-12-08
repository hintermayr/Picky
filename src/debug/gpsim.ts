import * as cp from 'child_process';
import { EventEmitter } from 'events';

/**
 * Treiber für den gpsim-Simulator über dessen CLI (stdin/stdout).
 *
 * gpsim wird mit "-i" (interaktiv, kein GUI) gestartet. Wir senden Kommandos und
 * lesen die Ausgabe bis zur nächsten Prompt. Die exakte Prompt-/Ausgabe-Syntax
 * variiert leicht zwischen gpsim-Versionen — Parsing ist daher bewusst tolerant,
 * und die Kommando-Strings sind hier zentralisiert, damit sie leicht anpassbar sind.
 */
export class GpsimDriver extends EventEmitter {
  private proc?: cp.ChildProcessWithoutNullStreams;
  private buffer = '';
  private pending?: { resolve: (out: string) => void; chunks: string[] };
  private readonly promptRe = /gpsim>\s*$/m;

  constructor(private readonly gpsimPath: string, private readonly cwd: string) {
    super();
  }

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.proc = cp.spawn(this.gpsimPath, ['-i'], { cwd: this.cwd });
      } catch (e) {
        reject(e);
        return;
      }
      this.proc.stdout.setEncoding('utf8');
      this.proc.stderr.setEncoding('utf8');
      this.proc.stdout.on('data', (d: string) => this.onData(d));
      this.proc.stderr.on('data', (d: string) => this.emit('log', d));
      this.proc.on('exit', (code) => this.emit('exit', code ?? 0));
      this.proc.on('error', reject);
      // Give gpsim a moment to print its banner / first prompt.
      setTimeout(resolve, 300);
    });
  }

  private onData(d: string): void {
    this.buffer += d;
    this.emit('log', d);
    if (this.pending) {
      this.pending.chunks.push(d);
      if (this.promptRe.test(this.buffer)) {
        const out = this.pending.chunks.join('');
        this.pending.resolve(out);
        this.pending = undefined;
        this.buffer = '';
      }
    } else {
      // Unsolicited output (e.g. a breakpoint hit during 'run') — flag a stop.
      if (/(break|halt|stop)/i.test(d)) {
        this.emit('halt', d);
      }
    }
  }

  /** Send a command and wait for the next prompt (or timeout). */
  cmd(line: string, timeoutMs = 4000): Promise<string> {
    return new Promise((resolve) => {
      if (!this.proc) {
        resolve('');
        return;
      }
      this.buffer = '';
      this.pending = { resolve, chunks: [] };
      const to = setTimeout(() => {
        if (this.pending) {
          const out = this.pending.chunks.join('');
          this.pending = undefined;
          resolve(out);
        }
      }, timeoutMs);
      const done = this.pending.resolve;
      this.pending.resolve = (o) => {
        clearTimeout(to);
        done(o);
      };
      this.proc.stdin.write(line.endsWith('\n') ? line : line + '\n');
    });
  }

  /** Fire-and-forget: used for 'run', whose return is signalled via the 'halt' event. */
  write(line: string): void {
    this.proc?.stdin.write(line.endsWith('\n') ? line : line + '\n');
  }

  stop(): void {
    if (this.proc) {
      try {
        this.proc.stdin.write('quit\n');
      } catch {
        /* ignore */
      }
      this.proc.kill();
      this.proc = undefined;
    }
  }

  // ---- high-level helpers (command strings centralised here) ----

  async load(codFile: string): Promise<string> {
    return this.cmd(`load ${codFile}`);
  }

  async setFrequency(hz: number): Promise<void> {
    await this.cmd(`frequency ${hz}`);
  }

  /** Set an execution breakpoint at an absolute program address. */
  async setAddrBreakpoint(addr: number): Promise<string> {
    return this.cmd(`break e 0x${addr.toString(16)}`);
  }

  /** Set an execution breakpoint on a symbol (e.g. SDCC's _main). */
  async setSymbolBreakpoint(sym: string): Promise<string> {
    return this.cmd(`break e ${sym}`);
  }

  async clearAllBreakpoints(): Promise<void> {
    // Breakpoints tragen fortlaufende Nummern; "break" listet sie, Entfernen via Nummer.
    const listing = await this.cmd('break');
    const nums = [...listing.matchAll(/^\s*(\d+):/gm)].map((m) => parseInt(m[1], 10));
    for (const n of nums.reverse()) {
      await this.cmd(`delete ${n}`);
    }
  }

  /** Run until a breakpoint/halt; resolves with gpsim's output at the stop. */
  async run(timeoutMs = 60000): Promise<string> {
    return this.cmd('run', timeoutMs);
  }

  async stepOver(): Promise<string> {
    return this.cmd('next');
  }

  async stepInto(): Promise<string> {
    return this.cmd('step');
  }

  async reset(): Promise<string> {
    return this.cmd('reset');
  }

  /** Dump all registers/SFRs (textual). */
  async dumpRegisters(): Promise<string> {
    return this.cmd('dump r');
  }
}
