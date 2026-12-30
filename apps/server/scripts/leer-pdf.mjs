// Saca el texto de un PDF, página a página, en JSON. Va en un proceso aparte: un PDF enorme o roto no frena Umbra.
import fs from 'node:fs';
import { extractText, getDocumentProxy } from 'unpdf';

try {
  const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync(process.argv[2])));
  const { text } = await extractText(pdf, { mergePages: false });
  process.stdout.write(JSON.stringify({ paginas: text }), () => process.exit(0));
} catch (e) {
  process.stdout.write(JSON.stringify({ error: e?.name === 'PasswordException' ? 'clave' : 'roto' }), () => process.exit(0));
}
