// Espera a que la plataforma responda (máx. 3 min) y abre el navegador. Lo usan iniciar.cmd e iniciar.command.
import { spawn } from 'node:child_process';
const url = process.argv[2] ?? 'http://localhost:4317';
for (let i = 0; i < 180; i++) {
  try {
    if ((await fetch(`${url}/api/salud`)).ok) {
      if (process.platform === 'darwin') spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
      else spawn('cmd.exe', ['/d', '/c', 'start', '""', url], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref();
      process.exit(0);
    }
  } catch { /* todavía arrancando */ }
  await new Promise((r) => setTimeout(r, 1000));
}
