import { generatePrivateKey, secp256k1, binToHex } from '@bitauth/libauth';
import { writeFileSync, existsSync } from 'fs';

const SECRET_PATH = './demo-keys.secret.json';
const PUBLIC_PATH = './demo-keys.public.json';

if (existsSync(SECRET_PATH)) {
  console.log('demo-keys.secret.json already exists — not overwriting.');
  console.log('Delete it first if you really want to rotate the demo identities.');
  process.exit(0);
}

function newKeypair() {
  const priv = generatePrivateKey();
  const pub = secp256k1.derivePublicKeyCompressed(priv);
  return { priv: binToHex(priv), pub: binToHex(pub) };
}

const worker = newKeypair();
const oracle = newKeypair();

writeFileSync(SECRET_PATH, JSON.stringify({ worker, oracle }, null, 2));
writeFileSync(
  PUBLIC_PATH,
  JSON.stringify({ workerPK: worker.pub, oraclePK: oracle.pub }, null, 2),
);

console.log('Generated demo identities:');
console.log('  worker pubkey :', worker.pub);
console.log('  oracle pubkey :', oracle.pub);
console.log();
console.log('Wrote demo-keys.secret.json (gitignored) and demo-keys.public.json (safe to commit).');
