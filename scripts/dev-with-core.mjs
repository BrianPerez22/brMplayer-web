#!/usr/bin/env node
/**
 * Arranca brMplayer-web y, si el core local `brMplayer` no está encendido todavía,
 * lo lanza automáticamente en modo local y lo cierra al salir (Ctrl+C).
 */
import net from "node:net";
import { stripVTControlCharacters } from "node:util";
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const targetUrl = (process.env.BRM_SERVER || 'http://127.0.0.1:3010').replace(/\/$/, '');
const isLocalTarget = /^https?:\/\/(127\.0\.0\.1|localhost|\[\:\:1\])(:\d+)?$/i.test(targetUrl);

const envWithCargo = {
  ...process.env,
  PATH: `${path.join(os.homedir(), '.cargo', 'bin')}${path.delimiter}${process.env.PATH || ''}`,
};

async function isCoreUp() {
  try {
    const res = await fetch(`${targetUrl}/api/v1/health`, { signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForCore(timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isCoreUp()) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function resolveCoreCommand() {
  if (process.env.BRM_CORE_BIN && fs.existsSync(process.env.BRM_CORE_BIN)) {
    return { cmd: process.env.BRM_CORE_BIN, args: ['--mode', 'local'], cwd: webDir };
  }

  const cargoManifest = path.resolve(webDir, '..', 'brMplayer', 'Cargo.toml');
  if (fs.existsSync(cargoManifest)) {
    return {
      cmd: 'cargo',
      args: ['run', '--manifest-path', cargoManifest, '--bin', 'brmplayer', '--', '--mode', 'local'],
      cwd: path.resolve(webDir, '..', 'brMplayer'),
    };
  }

  // Último intento: binario instalado globalmente en PATH (ej. /usr/bin/brmplayer)
  return { cmd: 'brmplayer', args: ['--mode', 'local'], cwd: webDir };
}

function tailscaleIP() {
  try {
    const ip = execFileSync('tailscale', ['ip', '-4'], {
      encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (net.isIPv4(ip)) return ip;
  } catch {
    // El cliente gráfico puede estar activo sin la CLI en PATH.
    return os.networkInterfaces().tailscale0?.find(a => a.family === 'IPv4')?.address;
  }
}

// Reenvía también WebSockets sin abrir el servidor de desarrollo a la LAN.
function shareWeb(ip, port) {
  const server = net.createServer(client => {
    const local = net.connect(port, '127.0.0.1');
    client.on('error', () => local.destroy());
    local.on('error', () => client.destroy());
    client.on('close', () => local.destroy());
    local.on('close', () => client.destroy());
    client.pipe(local).pipe(client);
  });
  server.on('error', err => console.warn('[Tailscale]', err.message));
  server.listen(port, ip, () => {
    console.log(`[Tailscale] http://${ip}:${port} (modo local sin contraseña)`);
  });
}

let coreProc = null;
let nextProc = null;
let cleaning = false;

function cleanup(code = 0) {
  if (cleaning) return;
  cleaning = true;
  if (nextProc && !nextProc.killed) nextProc.kill('SIGTERM');
  if (coreProc && !coreProc.killed) {
    console.log('\n[brMplayer] Cerrando core local…');
    coreProc.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 150);
}

process.on('SIGINT', () => cleanup(0));
process.on('SIGTERM', () => cleanup(0));

async function main() {
  if (await isCoreUp()) {
    console.log(`[brMplayer] Core detectado en ${targetUrl}`);
  } else if (!isLocalTarget) {
    console.warn(`[brMplayer] ${targetUrl} no responde todavía (destino remoto; no se arranca core local).`);
  } else {
    const spec = resolveCoreCommand();
    console.log(`[brMplayer] Iniciando core local (${spec.cmd})…`);
    coreProc = spawn(spec.cmd, spec.args, {
      cwd: spec.cwd,
      env: envWithCargo,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    coreProc.stdout?.on('data', (d) => process.stdout.write(`[core] ${d}`));
    coreProc.stderr?.on('data', (d) => process.stderr.write(`[core] ${d}`));
    coreProc.on('error', (err) => {
      console.error(`[brMplayer] No se pudo iniciar el core (${spec.cmd}): ${err.message}`);
      coreProc = null;
    });

    const ready = await waitForCore(120_000);
    if (ready) console.log(`[brMplayer] Core listo en ${targetUrl}`);
    else console.warn('[brMplayer] El core tardó demasiado en responder; abriendo Next.js de todos modos…');
  }

  const args = process.argv.slice(2);
  const customHost = args.some(arg => /^(-H|--hostname)(=|$)/.test(arg));
  const ip = customHost ? undefined : tailscaleIP();
  if (!customHost) {
    args.unshift('--hostname', '127.0.0.1');
    if (!ip) console.warn('[Tailscale] Sin IPv4 detectada. Solo acceso local.');
  }
  const nextBin = path.join(webDir, 'node_modules', '.bin', 'next');
  nextProc = spawn(nextBin, ['dev', ...args], {
    cwd: webDir,
    stdio: ['inherit', 'pipe', 'inherit'],
    env: { ...envWithCargo, BRM_TAILSCALE_IP: ip || '' },
  });
  nextProc.stdout.pipe(process.stdout);
  if (ip) {
    // Next puede seleccionar otro puerto si el predeterminado está ocupado.
    let output = '';
    function detectPort(chunk) {
      output += chunk.toString();
      const match = stripVTControlCharacters(output).match(/http:\/\/127\.0\.0\.1:(\d+)\s/);
      if (!match) return;
      nextProc.stdout.off('data', detectPort);
      shareWeb(ip, Number(match[1]));
    }
    nextProc.stdout.on('data', detectPort);
  }
  nextProc.on('exit', (code) => cleanup(code ?? 0));
}

main().catch((err) => {
  console.error(err);
  cleanup(1);
});
