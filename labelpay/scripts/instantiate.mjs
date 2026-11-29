import { Contract } from 'cashscript';
import {
  generatePrivateKey,
  secp256k1,
  hash160,
  hexToBin,
  binToHex,
  utf8ToBin,
} from '@bitauth/libauth';
import { readFileSync } from 'fs';

const artifact = JSON.parse(readFileSync('./artifacts/TaskEscrow.json', 'utf8'));
const demoKeys = JSON.parse(readFileSync('./demo-keys.public.json', 'utf8'));

function newKeypair() {
  const priv = generatePrivateKey();
  const pub = secp256k1.derivePublicKeyCompressed(priv);
  return { priv, pub };
}

const worker = { pub: hexToBin(demoKeys.workerPK) };
const requester = newKeypair();
const oracle = { pub: hexToBin(demoKeys.oraclePK) };

const taskId = hash160(utf8ToBin('label-500-product-images-v1'));
const deadline = BigInt(Math.floor(Date.now() / 1000) + 24 * 60 * 60);
const threshold = 90n;

const contract = new Contract(
  artifact,
  [worker.pub, requester.pub, oracle.pub, taskId, threshold, deadline],
  { provider: { network: 'mainnet' } },
);

console.log('--- LabelPay covenant instance ---');
console.log('Covenant address :', contract.address);
console.log('Task ID (hex)    :', binToHex(taskId));
console.log('Deadline (unix)  :', deadline, new Date(Number(deadline) * 1000).toISOString());
console.log();
console.log('For a scored oracle attestation against this taskId, see');
console.log('scripts/score-and-attest.mjs — it scores a real submission and');
console.log('signs taskId + scoreByte, which is what release() now expects.');
