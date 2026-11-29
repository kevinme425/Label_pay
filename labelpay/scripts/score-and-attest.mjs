import { Contract } from 'cashscript';
import { generatePrivateKey, secp256k1, hash160, hexToBin, binToHex, utf8ToBin } from '@bitauth/libauth';
import { readFileSync } from 'fs';
import { scoreSubmission, signAttestation, verifyAttestation } from './oracle.mjs';

const artifact = JSON.parse(readFileSync('./artifacts/TaskEscrow.json', 'utf8'));
const demoKeys = JSON.parse(readFileSync('./demo-keys.secret.json', 'utf8'));

function newKeypair() {
  const priv = generatePrivateKey();
  const pub = secp256k1.derivePublicKeyCompressed(priv);
  return { priv, pub };
}

const worker = { pub: hexToBin(demoKeys.worker.pub) };
const requester = newKeypair();
const oracle = { priv: hexToBin(demoKeys.oracle.priv), pub: hexToBin(demoKeys.oracle.pub) };

const taskId = hash160(utf8ToBin('label-500-product-images-v1'));
const threshold = 90n;
const deadline = BigInt(Math.floor(Date.now() / 1000) + 24 * 60 * 60);

const contract = new Contract(
  artifact,
  [worker.pub, requester.pub, oracle.pub, taskId, threshold, deadline],
  { provider: { network: 'mainnet' } },
);

console.log('--- LabelPay covenant instance ---');
console.log('Covenant address :', contract.address);
console.log('Threshold        :', threshold.toString() + '%');
console.log();

const goldStandard = [
  { id: 'img-001', category: 'footwear' },
  { id: 'img-002', category: 'electronics' },
  { id: 'img-003', category: 'apparel' },
  { id: 'img-004', category: 'home-goods' },
  { id: 'img-005', category: 'footwear' },
  { id: 'img-006', category: 'electronics' },
  { id: 'img-007', category: 'apparel' },
  { id: 'img-008', category: 'beauty' },
  { id: 'img-009', category: 'home-goods' },
  { id: 'img-010', category: 'footwear' },
];

function runSubmission(label, submission) {
  console.log(`=== ${label} ===`);
  const { score, matches, total } = scoreSubmission(goldStandard, submission);
  console.log(`Score: ${score}% (${matches}/${total} correct)`);

  if (score < Number(threshold)) {
    console.log(`Below threshold (${threshold}%) — oracle would refuse to attest a release.`);
    console.log();
    return;
  }

  const { scoreByte, message, signature } = signAttestation(oracle.priv, taskId, score);
  const valid = verifyAttestation(oracle.pub, message, signature);

  console.log('Oracle attestation:');
  console.log('  scoreByte :', binToHex(scoreByte));
  console.log('  message   :', binToHex(message), '(taskId + scoreByte)');
  console.log('  signature :', binToHex(signature));
  console.log('  verifies locally against oraclePK:', valid);
  console.log();
}

runSubmission('Worker submission A (high quality)', [
  { id: 'img-001', category: 'footwear' },
  { id: 'img-002', category: 'electronics' },
  { id: 'img-003', category: 'apparel' },
  { id: 'img-004', category: 'home-goods' },
  { id: 'img-005', category: 'footwear' },
  { id: 'img-006', category: 'electronics' },
  { id: 'img-007', category: 'apparel' },
  { id: 'img-008', category: 'home-goods' },
  { id: 'img-009', category: 'home-goods' },
  { id: 'img-010', category: 'footwear' },
]);

runSubmission('Worker submission B (low quality)', [
  { id: 'img-001', category: 'apparel' },
  { id: 'img-002', category: 'apparel' },
  { id: 'img-003', category: 'apparel' },
  { id: 'img-004', category: 'home-goods' },
  { id: 'img-005', category: 'apparel' },
  { id: 'img-006', category: 'electronics' },
  { id: 'img-007', category: 'apparel' },
  { id: 'img-008', category: 'apparel' },
  { id: 'img-009', category: 'home-goods' },
  { id: 'img-010', category: 'apparel' },
]);
