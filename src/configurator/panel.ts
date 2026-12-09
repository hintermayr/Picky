import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getConfig } from '../config';
import { Device, loadDevices } from '../devices';
import { generate, emitBoardHeader } from './codegen';
import { GenConfig, defaultGenConfig } from './model';
import { Compiler } from '../config';

/**
 * Give a freshly selected MCU its baseline hardware configuration: write
 * .picky/mcc.json with the device's fuse defaults and generate
 * generated/mcc_config.{h,c}, so a build right after choosing the device already
 * has correct, device-specific config bits. Existing config for the SAME device
 * is left untouched (we never clobber the user's edits); a config left over from
 * a DIFFERENT device is replaced, because its fuses/pins would not fit.
 */
export async function seedDeviceConfig(
  folder: vscode.WorkspaceFolder,
  device: Device,
  compiler: Compiler,
  clockHz: number
): Promise<'kept' | 'seeded'> {
  const dir = path.join(folder.uri.fsPath, '.picky');
  const file = path.join(dir, 'mcc.json');
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as GenConfig;
    if (saved.device?.toLowerCase() === device.id.toLowerCase()) {
      return 'kept';
    }
  } catch {
    /* no (valid) config yet — seed one */
  }
  const config = defaultGenConfig(device, compiler, clockHz);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(file, JSON.stringify(config, null, 2), 'utf8');
  const { header, source } = generate(device, config);
  const genDir = path.join(folder.uri.fsPath, 'generated');
  await fs.promises.mkdir(genDir, { recursive: true });
  await fs.promises.writeFile(path.join(genDir, 'mcc_config.h'), header, 'utf8');
  await fs.promises.writeFile(path.join(genDir, 'mcc_config.c'), source, 'utf8');
  return 'seeded';
}

export class ConfiguratorPanel {
  public static current: ConfiguratorPanel | undefined;
  private readonly panel: vscode.WebviewPanel;
  private disposables: vscode.Disposable[] = [];

  static show(ctx: vscode.ExtensionContext, folder: vscode.WorkspaceFolder): void {
    if (ConfiguratorPanel.current) {
      ConfiguratorPanel.current.panel.reveal(vscode.ViewColumn.One);
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      'pickyConfigurator',
      'Picky Konfigurator',
      vscode.ViewColumn.One,
      { enableScripts: true, retainContextWhenHidden: true }
    );
    ConfiguratorPanel.current = new ConfiguratorPanel(ctx, folder, panel);
  }

  /** Re-sync an already open configurator with the project's current device. */
  static refreshIfOpen(): void {
    ConfiguratorPanel.current?.refresh();
  }

  private constructor(
    private readonly ctx: vscode.ExtensionContext,
    private readonly folder: vscode.WorkspaceFolder,
    panel: vscode.WebviewPanel
  ) {
    this.panel = panel;
    this.panel.webview.html = this.html();
    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage((m) => this.onMessage(m), null, this.disposables);
    // Wird das Gerät anderswo gewählt (Quick-Pick) oder das Panel wieder
    // sichtbar, soll der Konfigurator das aktuelle Projekt-Gerät zeigen.
    this.panel.onDidChangeViewState(
      (e) => {
        if (e.webviewPanel.visible) {
          this.refresh();
        }
      },
      null,
      this.disposables
    );
    vscode.workspace.onDidChangeConfiguration(
      (e) => {
        if (e.affectsConfiguration('picky.device', this.folder.uri)) {
          this.refresh();
        }
      },
      null,
      this.disposables
    );
  }

  /** Push the current project device/config into the webview. */
  private refresh(): void {
    this.post({ type: 'init', ...this.devicePayload() });
  }

  private configPath(): string {
    return path.join(this.folder.uri.fsPath, '.picky', 'mcc.json');
  }

  private loadSaved(): GenConfig | undefined {
    try {
      return JSON.parse(fs.readFileSync(this.configPath(), 'utf8')) as GenConfig;
    } catch {
      return undefined;
    }
  }

  private devicePayload() {
    const cfg = getConfig(this.folder.uri);
    const all = loadDevices(this.ctx);
    const devices = all.map((d) => ({ id: d.id, name: d.name, family: d.family }));
    // Das im Projekt gewählte Gerät (picky.device) hat Vorrang. Eine gespeicherte
    // .picky/mcc.json zählt nur, wenn sie zum selben Gerät gehört — so folgt der
    // Konfigurator einer Neuwahl im Quick-Pick, statt an altem Config zu kleben.
    const saved = this.loadSaved();
    const effective = all.find((d) => d.id.toLowerCase() === cfg.device.toLowerCase()) ?? all[0];
    const savedMatches = saved?.device?.toLowerCase() === effective?.id.toLowerCase();
    return {
      devices,
      settings: { compiler: cfg.compiler, clockHz: cfg.clockHz, device: effective?.id ?? cfg.device },
      saved: savedMatches ? saved : null,
      device: effective,
    };
  }

  private async onMessage(m: { type: string; [k: string]: unknown }): Promise<void> {
    switch (m.type) {
      case 'ready':
        this.post({ type: 'init', ...this.devicePayload() });
        return;
      case 'selectDevice': {
        const dev = loadDevices(this.ctx).find((d) => d.id === m.device);
        this.post({ type: 'device', device: dev });
        return;
      }
      case 'generate':
        await this.doGenerate(m.config as GenConfig, true);
        return;
      case 'save':
        await this.saveConfig(m.config as GenConfig);
        vscode.window.showInformationMessage('Picky: Konfiguration gespeichert.');
        return;
    }
  }

  private async saveConfig(config: GenConfig): Promise<void> {
    const dir = path.join(this.folder.uri.fsPath, '.picky');
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(this.configPath(), JSON.stringify(config, null, 2), 'utf8');
    // keep picky.device/compiler/clock in sync
    const c = vscode.workspace.getConfiguration('picky', this.folder.uri);
    await c.update('device', config.device, vscode.ConfigurationTarget.WorkspaceFolder);
    await c.update('compiler', config.compiler, vscode.ConfigurationTarget.WorkspaceFolder);
    await c.update('clockHz', config.clockHz, vscode.ConfigurationTarget.WorkspaceFolder);
  }

  private async doGenerate(config: GenConfig, alsoSave: boolean): Promise<void> {
    const device = loadDevices(this.ctx).find((d) => d.id === config.device);
    if (!device) {
      vscode.window.showErrorMessage(`Picky: Gerät ${config.device} unbekannt.`);
      return;
    }
    const { header, source } = generate(device, config);
    const genDir = path.join(this.folder.uri.fsPath, 'generated');
    await fs.promises.mkdir(genDir, { recursive: true });
    await fs.promises.writeFile(path.join(genDir, 'mcc_config.h'), header, 'utf8');
    await fs.promises.writeFile(path.join(genDir, 'mcc_config.c'), source, 'utf8');
    // PIC32C: Peripherie-Instanzen/Pins als Board-Header, den hal.h automatisch einzieht.
    const board = emitBoardHeader(device, config);
    if (board) {
      await fs.promises.writeFile(path.join(genDir, 'picky_board.h'), board, 'utf8');
    }
    if (alsoSave) {
      await this.saveConfig(config);
    }
    const doc = await vscode.workspace.openTextDocument(path.join(genDir, 'mcc_config.c'));
    await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside);
    vscode.window.showInformationMessage('Picky: generated/mcc_config.{h,c} erzeugt.');
  }

  private post(msg: unknown): void {
    void this.panel.webview.postMessage(msg);
  }

  dispose(): void {
    ConfiguratorPanel.current = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      this.disposables.pop()?.dispose();
    }
  }

  private html(): string {
    const nonce = String(Math.random()).slice(2);
    const csp = `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';`;
    return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 12px 18px; }
  h1 { font-size: 1.3em; } h2 { font-size: 1.05em; margin-top: 1.4em; border-bottom: 1px solid var(--vscode-panel-border); padding-bottom: 4px; }
  .row { display: flex; gap: 10px; align-items: center; margin: 6px 0; flex-wrap: wrap; }
  label { min-width: 150px; }
  select, input { background: var(--vscode-input-background); color: var(--vscode-input-foreground);
    border: 1px solid var(--vscode-input-border, transparent); padding: 3px 6px; border-radius: 3px; }
  input[type=number] { width: 110px; }
  table { border-collapse: collapse; width: 100%; margin-top: 6px; }
  th, td { text-align: left; padding: 3px 8px; border-bottom: 1px solid var(--vscode-panel-border); font-size: 0.92em; }
  button { background: var(--vscode-button-background); color: var(--vscode-button-foreground);
    border: none; padding: 6px 14px; border-radius: 3px; cursor: pointer; margin-right: 8px; }
  button.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
  .peri { border: 1px solid var(--vscode-panel-border); border-radius: 4px; padding: 8px 12px; margin: 6px 0; }
  .muted { opacity: 0.7; font-size: 0.9em; }
  .sticky { position: sticky; top: 0; background: var(--vscode-editor-background); padding: 10px 0; z-index: 2; }
</style>
</head>
<body>
  <div class="sticky">
    <h1>⚙️ Picky Hardware-Konfigurator</h1>
    <button id="gen">Code generieren</button>
    <button id="save" class="secondary">Nur speichern</button>
    <span id="status" class="muted"></span>
  </div>

  <h2>System</h2>
  <div class="row"><label>Gerät</label><select id="device"></select><span id="devinfo" class="muted"></span></div>
  <div class="row"><label>Compiler</label>
    <select id="compiler"><option value="sdcc">SDCC</option><option value="xc8">XC8</option><option value="xc16">XC16</option><option value="xc32">XC32</option></select>
  </div>
  <div class="row"><label>Taktfrequenz F_CPU (Hz)</label><input type="number" id="clock" value="4000000"></div>

  <h2>Konfigurationsbits (Fuses)</h2>
  <div id="fuses"></div>

  <h2>Pin-Manager</h2>
  <table id="pins"><thead><tr><th>Pin</th><th>Richtung</th><th>Init</th><th>Pull-up</th><th>Label</th></tr></thead><tbody></tbody></table>

  <h2>Peripherie</h2>
  <div id="peripherals"></div>

<script nonce="${nonce}">
const vscode = acquireVsCodeApi();
let DEVICE = null;
let SAVED = null;

function el(tag, attrs={}, ...kids){ const e=document.createElement(tag); for(const k in attrs){ if(k==='value')e.value=attrs[k]; else e.setAttribute(k,attrs[k]); } kids.forEach(c=>e.append(c)); return e; }

window.addEventListener('message', ev => {
  const m = ev.data;
  if (m.type === 'init') {
    const sel = document.getElementById('device');
    sel.innerHTML = '';
    m.devices.forEach(d => sel.append(el('option',{value:d.id}, d.name + ' ('+d.family+')')));
    SAVED = m.saved || null;
    const initialDev = (SAVED && SAVED.device) || m.settings.device;
    sel.value = initialDev;
    document.getElementById('compiler').value = (SAVED && SAVED.compiler) || m.settings.compiler;
    document.getElementById('clock').value = (SAVED && SAVED.clockHz) || m.settings.clockHz;
    DEVICE = m.device;
    renderDevice();
  } else if (m.type === 'device') {
    DEVICE = m.device; SAVED = null; renderDevice();
  }
});

document.getElementById('device').addEventListener('change', e => {
  vscode.postMessage({type:'selectDevice', device: e.target.value});
});

function renderDevice(){
  if(!DEVICE){ return; }
  document.getElementById('devinfo').textContent =
    (DEVICE.pins||'?')+'-Pin · '+(DEVICE.flashWords||'?')+' Flash-Words · '+(DEVICE.ramBytes||'?')+' B RAM';
  renderFuses(); renderPins(); renderPeripherals();
}

function renderFuses(){
  const host = document.getElementById('fuses'); host.innerHTML='';
  (DEVICE.fuses||[]).forEach(f => {
    const sel = el('select',{id:'fuse_'+f.setting});
    f.options.forEach(o => sel.append(el('option',{value:o.label}, o.label)));
    sel.value = (SAVED && SAVED.fuses && SAVED.fuses[f.setting]) || f.default;
    host.append(el('div',{class:'row'}, el('label',{}, f.label+' ('+f.setting+')'), sel));
  });
}

function renderPins(){
  const tb = document.querySelector('#pins tbody'); tb.innerHTML='';
  const savedPins = {}; if(SAVED && SAVED.pins){ SAVED.pins.forEach(p=>savedPins[p.port+p.bit]=p); }
  (DEVICE.ports||[]).forEach(port => {
    for(let b=0;b<port.bits;b++){
      const key = port.name+b; const sp = savedPins[key] || {};
      const dir = el('select',{'data-port':port.name,'data-bit':b,class:'pdir'});
      ['unused','in','out','analog'].forEach(d=>dir.append(el('option',{value:d}, d)));
      dir.value = sp.dir || 'unused';
      const ini = el('select',{class:'pini'}); ['0','1'].forEach(v=>ini.append(el('option',{value:v},v))); ini.value = String(sp.initial||0);
      const pu = el('input',{type:'checkbox',class:'ppu'}); if(sp.pullup) pu.setAttribute('checked','');
      const lbl = el('input',{type:'text',class:'plbl',value: sp.label||''});
      tb.append(el('tr',{}, el('td',{},'R'+key), el('td',{},dir), el('td',{},ini), el('td',{},pu), el('td',{},lbl)));
    }
  });
}

function peri(id,title,bodyNodes){
  const box = el('div',{class:'peri'});
  const cb = el('input',{type:'checkbox',id:'p_'+id});
  const s = SAVED && SAVED.peripherals && SAVED.peripherals[id];
  if(s && s.enabled) cb.setAttribute('checked','');
  box.append(el('div',{class:'row'}, cb, el('label',{style:'min-width:auto;font-weight:bold'}, title)));
  bodyNodes.forEach(n=>box.append(n)); return box;
}

function isArm(){ return !!(DEVICE && DEVICE.family === 'pic32c'); }
/* ArmPin {group,pin,func} -> "PA04/D" für die Vorbelegung. */
function pinStr(p){ if(!p) return ''; const g=String.fromCharCode(65+(p.group||0)); const n=('0'+(p.pin||0)).slice(-2); const f=String.fromCharCode(65+(p.func||0)); return 'P'+g+n+'/'+f; }
/* Eine Zeile Text-Eingabe für eine PIC32C-Pin-Zuordnung (Notation PAxx/F). */
function armPinRow(id,label,def){ return el('div',{class:'row'}, el('label',{}, label), el('input',{type:'text',id:id,value:def||'',placeholder:'PA04/D'})); }
function armNumRow(id,label,def){ return el('div',{class:'row'}, el('label',{}, label), el('input',{type:'number',id:id,value:(def===undefined?0:def),style:'width:70px'})); }

function renderPeripherals(){
  const host = document.getElementById('peripherals'); host.innerHTML='';
  const per = (DEVICE.peripherals||[]); const S = (SAVED&&SAVED.peripherals)||{};
  const arm = isArm();
  if(arm){ host.append(el('div',{class:'muted',style:'margin-bottom:6px'},'PIC32C: Instanz (SERCOM/TC) und Pins je Peripherie zuweisen — Pin-Notation PAxx/F (Port+Nr./Mux-Funktion A–H). Erzeugt picky_board.h.')); }
  if(per.includes('uart')){ const b=[el('div',{class:'row'}, el('label',{},'Baudrate'), el('input',{type:'number',id:'uart_baud',value:(S.uart&&S.uart.baud)||9600}))];
    if(arm){ b.push(armNumRow('uart_sercom','SERCOM-Instanz',(S.uart&&S.uart.sercom!==undefined)?S.uart.sercom:0));
      b.push(armPinRow('uart_tx','TxD-Pin', pinStr(S.uart&&S.uart.tx)||'PA04/D'));
      b.push(armPinRow('uart_rx','RxD-Pin', pinStr(S.uart&&S.uart.rx)||'PA05/D')); }
    host.append(peri('uart','UART / EUSART',b)); }
  if(per.includes('adc')) host.append(peri('adc','ADC',[
    el('div',{class:'row muted'}, 'Referenz = Vdd')]));
  if(per.includes('timer0')) host.append(peri('timer0','Timer0',[
    el('div',{class:'row'}, el('label',{},'Periode (ms)'), el('input',{type:'number',id:'timer0_ms',value:(S.timer0&&S.timer0.periodMs)||10}))]));
  if(per.includes('timer1')) host.append(peri('timer1','Timer1',[
    el('div',{class:'row'}, el('label',{},'Periode (ms)'), el('input',{type:'number',id:'timer1_ms',value:(S.timer1&&S.timer1.periodMs)||100}))]));
  if(per.includes('pwm')||per.includes('ccp')){ const b=[
    el('div',{class:'row'}, el('label',{},'Frequenz (Hz)'), el('input',{type:'number',id:'pwm_freq',value:(S.pwm&&S.pwm.freqHz)||1000})),
    el('div',{class:'row'}, el('label',{},'Duty (%)'), el('input',{type:'number',id:'pwm_duty',value:(S.pwm&&S.pwm.dutyPct)||50}))];
    if(arm){ b.push(armNumRow('pwm_tc','TC-Instanz',(S.pwm&&S.pwm.tc!==undefined)?S.pwm.tc:2));
      b.push(armPinRow('pwm_wo','WO[1]-Pin', pinStr(S.pwm&&S.pwm.wo)||'PA11/E')); }
    host.append(peri('pwm','PWM',b)); }
  if(per.includes('spi')){ const b=[
    el('div',{class:'row'}, el('label',{},'Modus'), (()=>{const s=el('select',{id:'spi_master'});s.append(el('option',{value:'1'},'Master'));s.append(el('option',{value:'0'},'Slave'));s.value=(S.spi&&!S.spi.master)?'0':'1';return s;})())];
    if(arm){ b.push(armNumRow('spi_sercom','SERCOM-Instanz',(S.spi&&S.spi.sercom!==undefined)?S.spi.sercom:1));
      b.push(armPinRow('spi_sck','SCK-Pin', pinStr(S.spi&&S.spi.sck)||'PA17/C'));
      b.push(armPinRow('spi_mosi','MOSI-Pin', pinStr(S.spi&&S.spi.mosi)||'PA16/C'));
      b.push(armPinRow('spi_miso','MISO-Pin', pinStr(S.spi&&S.spi.miso)||'PA19/C')); }
    host.append(peri('spi','SPI',b)); }
  if(per.includes('i2c')){ const b=[
    el('div',{class:'row'}, el('label',{},'Takt (Hz)'), el('input',{type:'number',id:'i2c_freq',value:(S.i2c&&S.i2c.freqHz)||100000}))];
    if(arm){ b.push(armNumRow('i2c_sercom','SERCOM-Instanz',(S.i2c&&S.i2c.sercom!==undefined)?S.i2c.sercom:2));
      b.push(armPinRow('i2c_sda','SDA-Pin', pinStr(S.i2c&&S.i2c.sda)||'PA22/C'));
      b.push(armPinRow('i2c_scl','SCL-Pin', pinStr(S.i2c&&S.i2c.scl)||'PA23/C')); }
    host.append(peri('i2c','I²C',b)); }
  if(!host.children.length) host.append(el('div',{class:'muted'},'Keine konfigurierbaren Peripherien für dieses Gerät hinterlegt.'));
}

function num(id,def){ const e=document.getElementById(id); return e?Number(e.value):def; }
function on(id){ const e=document.getElementById(id); return e?e.checked:false; }
/* "PA04/D" -> {group,pin,func}; undefined wenn leer/ungültig. */
function parsePin(id){ const e=document.getElementById(id); if(!e) return undefined; const m=/^\\s*P([A-Da-d])\\s*(\\d{1,2})\\s*\\/\\s*([A-Ha-h])\\s*$/.exec(e.value||''); if(!m) return undefined; return { group:m[1].toUpperCase().charCodeAt(0)-65, pin:Number(m[2]), func:m[3].toUpperCase().charCodeAt(0)-65 }; }

function collect(){
  const fuses={}; (DEVICE.fuses||[]).forEach(f=>{ fuses[f.setting]=document.getElementById('fuse_'+f.setting).value; });
  const pins=[];
  document.querySelectorAll('#pins tbody tr').forEach(tr=>{
    const dir=tr.querySelector('.pdir'); if(dir.value==='unused')return;
    pins.push({ port:dir.getAttribute('data-port'), bit:Number(dir.getAttribute('data-bit')), dir:dir.value,
      initial:Number(tr.querySelector('.pini').value), pullup:tr.querySelector('.ppu').checked, label:tr.querySelector('.plbl').value });
  });
  const arm=isArm();
  const peripherals={};
  if(document.getElementById('p_uart')){ peripherals.uart={enabled:on('p_uart'),baud:num('uart_baud',9600)};
    if(arm){ peripherals.uart.sercom=num('uart_sercom',0); peripherals.uart.tx=parsePin('uart_tx'); peripherals.uart.rx=parsePin('uart_rx'); } }
  if(document.getElementById('p_adc')) peripherals.adc={enabled:on('p_adc'),refVdd:true};
  if(document.getElementById('p_timer0')) peripherals.timer0={enabled:on('p_timer0'),periodMs:num('timer0_ms',10)};
  if(document.getElementById('p_timer1')) peripherals.timer1={enabled:on('p_timer1'),periodMs:num('timer1_ms',100)};
  if(document.getElementById('p_pwm')){ peripherals.pwm={enabled:on('p_pwm'),freqHz:num('pwm_freq',1000),dutyPct:num('pwm_duty',50)};
    if(arm){ peripherals.pwm.tc=num('pwm_tc',2); peripherals.pwm.wo=parsePin('pwm_wo'); } }
  if(document.getElementById('p_spi')){ peripherals.spi={enabled:on('p_spi'),master:document.getElementById('spi_master').value==='1'};
    if(arm){ peripherals.spi.sercom=num('spi_sercom',1); peripherals.spi.sck=parsePin('spi_sck'); peripherals.spi.mosi=parsePin('spi_mosi'); peripherals.spi.miso=parsePin('spi_miso'); } }
  if(document.getElementById('p_i2c')){ peripherals.i2c={enabled:on('p_i2c'),freqHz:num('i2c_freq',100000)};
    if(arm){ peripherals.i2c.sercom=num('i2c_sercom',2); peripherals.i2c.sda=parsePin('i2c_sda'); peripherals.i2c.scl=parsePin('i2c_scl'); } }
  return { device: DEVICE.id, compiler: document.getElementById('compiler').value,
    clockHz: num('clock',4000000), fuses, pins, peripherals };
}

document.getElementById('gen').addEventListener('click',()=>{ vscode.postMessage({type:'generate',config:collect()}); });
document.getElementById('save').addEventListener('click',()=>{ vscode.postMessage({type:'save',config:collect()}); });

vscode.postMessage({type:'ready'});
</script>
</body>
</html>`;
  }
}
