import {
  LoggingDebugSession,
  InitializedEvent,
  StoppedEvent,
  TerminatedEvent,
  OutputEvent,
  Thread,
  StackFrame,
  Scope,
  Source,
  Variable,
} from '@vscode/debugadapter';
import { DebugProtocol } from '@vscode/debugprotocol';
import * as path from 'path';
import { GpsimDriver } from './gpsim';
import { CodMap, parseCodMap, locationForAddr } from './codmap';

interface LaunchArgs extends DebugProtocol.LaunchRequestArguments {
  program: string;
  device?: string;
  clockHz?: number;
  stopOnEntry?: boolean;
  gpsimPath?: string;
  gpvcPath?: string;
  cwd?: string;
}

const THREAD_ID = 1;

/** Standard-SFRs klassischer Mid-Range-PICs (Adresse im File-Register-Raum). */
const SFRS: Array<{ name: string; addr: number }> = [
  { name: 'STATUS', addr: 0x03 },
  { name: 'PORTA', addr: 0x05 },
  { name: 'PORTB', addr: 0x06 },
  { name: 'PORTC', addr: 0x07 },
  { name: 'PORTD', addr: 0x08 },
  { name: 'PORTE', addr: 0x09 },
  { name: 'TRISB', addr: 0x86 },
];

export class PicDebugSession extends LoggingDebugSession {
  private gpsim?: GpsimDriver;
  private map: CodMap = { lineToAddr: new Map(), addrToLine: [] };
  private curFile = '';
  private curLine = 1;
  private curPc = 0;
  private programDir = '';
  private cwd = process.cwd();

  constructor() {
    super('picky-gpsim.log');
    this.setDebuggerLinesStartAt1(true);
    this.setDebuggerColumnsStartAt1(true);
  }

  protected initializeRequest(
    response: DebugProtocol.InitializeResponse,
    _args: DebugProtocol.InitializeRequestArguments
  ): void {
    response.body = response.body || {};
    response.body.supportsConfigurationDoneRequest = true;
    response.body.supportsEvaluateForHovers = true;
    response.body.supportsRestartRequest = true;
    this.sendResponse(response);
    this.sendEvent(new InitializedEvent());
  }

  private parsePc(text: string): number | undefined {
    let m = /line_([0-9A-Fa-f]+)/.exec(text);
    if (m) {
      return parseInt(m[1], 16);
    }
    m = /p1[0-9a-z]+\s+0x([0-9A-Fa-f]+)/.exec(text);
    if (m) {
      return parseInt(m[1], 16);
    }
    return undefined;
  }

  private updateLocation(text: string): void {
    const pc = this.parsePc(text);
    if (pc === undefined) {
      return;
    }
    this.curPc = pc;
    const loc = locationForAddr(this.map, pc);
    if (loc) {
      this.curFile = loc.file;
      this.curLine = loc.line;
    }
  }

  protected async launchRequest(response: DebugProtocol.LaunchResponse, args: LaunchArgs): Promise<void> {
    this.cwd = args.cwd || process.cwd();
    this.programDir = path.dirname(path.resolve(this.cwd, args.program));
    if (args.gpvcPath) {
      this.map = parseCodMap(args.gpvcPath, path.resolve(this.cwd, args.program));
    }
    this.gpsim = new GpsimDriver(args.gpsimPath || 'gpsim', this.cwd);
    this.gpsim.on('log', (d: string) => this.sendEvent(new OutputEvent(d, 'stdout')));
    this.gpsim.on('exit', () => this.sendEvent(new TerminatedEvent()));

    try {
      await this.gpsim.start();
      const out = await this.gpsim.load(path.resolve(this.cwd, args.program));
      this.sendEvent(new OutputEvent(out, 'console'));
      if (args.clockHz) {
        await this.gpsim.setFrequency(args.clockHz);
      }
      await this.gpsim.reset();
    } catch (e) {
      this.sendErrorResponse(response, 1001, `gpsim konnte nicht gestartet werden: ${(e as Error).message}`);
      return;
    }

    this.sendResponse(response);

    if (args.stopOnEntry) {
      this.sendEvent(new StoppedEvent('entry', THREAD_ID));
    } else {
      void this.doContinue();
    }
  }

  protected async setBreakPointsRequest(
    response: DebugProtocol.SetBreakpointsResponse,
    args: DebugProtocol.SetBreakpointsArguments
  ): Promise<void> {
    const file = args.source.path ? path.basename(args.source.path) : '';
    const lines = args.breakpoints?.map((b) => b.line) ?? args.lines ?? [];
    const result: DebugProtocol.Breakpoint[] = [];
    if (this.gpsim) {
      await this.gpsim.clearAllBreakpoints();
      for (const line of lines) {
        const addr = this.map.lineToAddr.get(`${file}:${line}`);
        if (addr !== undefined) {
          await this.gpsim.setAddrBreakpoint(addr);
          result.push({ verified: true, line });
        } else {
          result.push({ verified: false, line, message: 'Keine Adresse für diese Zeile in der .cod' });
        }
      }
    }
    response.body = { breakpoints: result };
    this.sendResponse(response);
  }

  protected configurationDoneRequest(
    response: DebugProtocol.ConfigurationDoneResponse,
    _args: DebugProtocol.ConfigurationDoneArguments
  ): void {
    this.sendResponse(response);
  }

  private async doContinue(): Promise<void> {
    if (!this.gpsim) {
      return;
    }
    const out = await this.gpsim.run();
    this.updateLocation(out);
    this.sendEvent(new StoppedEvent('breakpoint', THREAD_ID));
  }

  protected continueRequest(
    response: DebugProtocol.ContinueResponse,
    _args: DebugProtocol.ContinueArguments
  ): void {
    this.sendResponse(response);
    void this.doContinue();
  }

  protected async nextRequest(
    response: DebugProtocol.NextResponse,
    _args: DebugProtocol.NextArguments
  ): Promise<void> {
    const out = (await this.gpsim?.stepOver()) ?? '';
    this.sendResponse(response);
    this.updateLocation(out);
    this.sendEvent(new StoppedEvent('step', THREAD_ID));
  }

  protected async stepInRequest(
    response: DebugProtocol.StepInResponse,
    _args: DebugProtocol.StepInArguments
  ): Promise<void> {
    const out = (await this.gpsim?.stepInto()) ?? '';
    this.sendResponse(response);
    this.updateLocation(out);
    this.sendEvent(new StoppedEvent('step', THREAD_ID));
  }

  protected stepOutRequest(
    response: DebugProtocol.StepOutResponse,
    _args: DebugProtocol.StepOutArguments
  ): void {
    void this.nextRequest(response as DebugProtocol.NextResponse, {} as DebugProtocol.NextArguments);
  }

  protected threadsRequest(response: DebugProtocol.ThreadsResponse): void {
    response.body = { threads: [new Thread(THREAD_ID, 'PIC-Core')] };
    this.sendResponse(response);
  }

  protected stackTraceRequest(
    response: DebugProtocol.StackTraceResponse,
    _args: DebugProtocol.StackTraceArguments
  ): void {
    const file = this.curFile ? path.resolve(this.programDir, this.curFile) : '';
    const src = file ? new Source(path.basename(file), file) : undefined;
    const name = `@0x${this.curPc.toString(16)}`;
    response.body = {
      stackFrames: [new StackFrame(0, name, src, this.curLine)],
      totalFrames: 1,
    };
    this.sendResponse(response);
  }

  protected scopesRequest(
    response: DebugProtocol.ScopesResponse,
    _args: DebugProtocol.ScopesArguments
  ): void {
    response.body = { scopes: [new Scope('Register (SFR)', 1, false)] };
    this.sendResponse(response);
  }

  /** Parse gpsim 'dump r' hex grid into a byte array indexed by file-register address. */
  private parseDump(text: string): Map<number, number> {
    const mem = new Map<number, number>();
    const rowRe = /^([0-9a-fA-F]{4}):\s+(.+)$/;
    for (const l of text.split('\n')) {
      const m = rowRe.exec(l.trimEnd());
      if (!m) {
        continue;
      }
      const base = parseInt(m[1], 16);
      const cells = m[2].trim().split(/\s+/).slice(0, 16);
      cells.forEach((c, i) => {
        if (/^[0-9a-fA-F]{2}$/.test(c)) {
          mem.set(base + i, parseInt(c, 16));
        }
      });
    }
    return mem;
  }

  protected async variablesRequest(
    response: DebugProtocol.VariablesResponse,
    _args: DebugProtocol.VariablesArguments
  ): Promise<void> {
    const vars: Variable[] = [new Variable('PC', `0x${this.curPc.toString(16)}`)];
    const dump = this.parseDump((await this.gpsim?.dumpRegisters()) ?? '');
    for (const sfr of SFRS) {
      const v = dump.get(sfr.addr);
      if (v !== undefined) {
        vars.push(new Variable(sfr.name, `0x${v.toString(16).padStart(2, '0')}`));
      }
    }
    response.body = { variables: vars };
    this.sendResponse(response);
  }

  protected restartRequest(response: DebugProtocol.RestartResponse): void {
    void this.gpsim?.reset().then(() => this.sendEvent(new StoppedEvent('entry', THREAD_ID)));
    this.sendResponse(response);
  }

  protected disconnectRequest(
    response: DebugProtocol.DisconnectResponse,
    _args: DebugProtocol.DisconnectArguments
  ): void {
    this.gpsim?.stop();
    this.sendResponse(response);
  }
}
