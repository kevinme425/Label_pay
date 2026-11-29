// Day 5 proof: the refund/timeout path, plus two negative tests that prove
// the covenant actively rejects bad spends on-chain — not just that the
// happy path works, but that the unhappy paths genuinely fail.
//
// Each test uses its own short-lived covenant instance (different taskId),
// so these don't collide with the Day 4 release-test covenant.
//
// Usage:
//   node scripts/chipnet-hardening-test.mjs fund-refund-task
//   node scripts/chipnet-hardening-test.mjs test-early-refund   (expect: rejected)
//   node scripts/chipnet-hardening-test.mjs test-refund         (after deadline — expect: success)
//
//   node scripts/chipnet-hardening-test.mjs fund-attack-task
//   node scripts/chipnet-hardening-test.mjs test-low-score-attack    (expect: rejected)
//   node scripts/chipnet-hardening-test.mjs test-wrong-signer-attack (expect: rejected)
//
//   node scripts/chipnet-hardening-test.mjs status

import { Contract, ElectrumNetworkProvider, SignatureTemplate, TransactionBuilder } from 'cashscript';
import {
  generatePrivateKey,
  secp256k1,
  hash160,
  hexToBin,
  binToHex,
  utf8ToBin,
  publicKeyToP2pkhCashAddress,
} from '@bitauth/libauth';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { signAttestation } from './oracle.mjs';

const ARTIFACT = JSON.parse(readFileSync('./artifacts/TaskEscrow.json', 'utf8'));
const DEMO_KEYS = JSON.parse(readFileSync('./demo-keys.secret.json', 'utf8'));
const CHIPNET_KEYS_PATH = './chipnet-keys.secret.json'; // reuse the same funded requester from Day 4
const STATE_PATH = './chipnet-hardening-state.json';
const FUND_SATS = 3000n;
const THRESHOLD = 90n;

const worker = { priv: hexToBin(DEMO_KEYS.worker.priv), pub: hexToBin(DEMO_KEYS.worker.pub) };
const oracle = { priv: hexToBin(DEMO_KEYS.oracle.priv), pub: hexToBin(DEMO_KEYS.oracle.pub) };

function loadRequester() {
  if (!existsSync(CHIPNET_KEYS_PATH)) {
    throw new Error('No chipnet-keys.secret.json found — run chipnet-test.mjs setup first.');
  }
  const saved = JSON.parse(readFileSync(CHIPNET_KEYS_PATH, 'utf8'));
  return { priv: hexToBin(saved.priv), pub: hexToBin(saved.pub) };
}

function loadOrCreateState() {
  if (existsSync(STATE_PATH)) return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  const state = {
    refundDeadline: Math.floor(Date.now() / 1000) + 90,
    attackDeadline: Math.floor(Date.now() / 1000) + 2 * 60 * 60,
  };
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
  return state;
}

function addr(pub) {
  return publicKeyToP2pkhCashAddress({ publicKey: pub, prefix: 'bchtest' }).address;
}

function contractFor(taskLabel, deadline, requesterPub, provider) {
  const taskId = hash160(utf8ToBin(taskLabel));
  return new Contract(
    ARTIFACT,
    [worker.pub, requesterPub, oracle.pub, taskId, THRESHOLD, BigInt(deadline)],
    { provider },
  );
}

async function fundOne(taskLabel, deadline, requester, provider, label) {
  const contract = contractFor(taskLabel, deadline, requester.pub, provider);
  console.log(`${label} covenant address:`, contract.address);

  const reqAddr = addr(requester.pub);
  const utxos = await provider.getUtxos(reqAddr);
  if (utxos.length === 0) {
    console.log(`No UTXOs at ${reqAddr} — fund your requester via the faucet first.`);
    return;
  }

  const FEE = 500n;
  const utxo = utxos[0];
  const change = utxo.satoshis - FUND_SATS - FEE;

  const sigTemplate = new SignatureTemplate(requester.priv);
  const builder = new TransactionBuilder({ provider })
    .addInput(utxo, sigTemplate.unlockP2PKH())
    .addOutput({ to: contract.address, amount: FUND_SATS });
  if (change > 546n) builder.addOutput({ to: reqAddr, amount: change });

  const tx = await builder.send();
  console.log(`${label} funded. txid:`, tx.txid);
}

async function cmdFundRefundTask() {
  const requester = loadRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { refundDeadline } = loadOrCreateState();
  await fundOne('label-500-refund-test', refundDeadline, requester, provider, 'Refund-test');
  console.log();
  console.log('Deadline (unix):', refundDeadline, new Date(refundDeadline * 1000).toISOString());
  console.log('Try `test-early-refund` now (should be rejected), then wait until the');
  console.log('deadline passes and run `test-refund` (should succeed).');
}

async function cmdTestEarlyRefund() {
  await attemptRefund(false);
}
async function cmdTestRefund() {
  await attemptRefund(true);
}

async function attemptRefund(expectSuccess) {
  const requester = loadRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { refundDeadline } = loadOrCreateState();
  const contract = contractFor('label-500-refund-test', refundDeadline, requester.pub, provider);

  const utxos = await provider.getUtxos(contract.address);
  if (utxos.length === 0) {
    console.log('No funds at the refund-test covenant — run `fund-refund-task` first.');
    return;
  }

  const reqAddr = addr(requester.pub);
  const sigTemplate = new SignatureTemplate(requester.priv);
  const utxo = utxos[0];
  const payout = utxo.satoshis - 1000n;

  const builder = new TransactionBuilder({ provider });
  builder.locktime = refundDeadline;
  builder
    .addInput(utxo, contract.unlock.refund(sigTemplate), { sequence: 0xfffffffe })
    .addOutput({ to: reqAddr, amount: payout });

  try {
    const tx = await builder.send();
    console.log('Refund transaction ACCEPTED. txid:', tx.txid);
    if (!expectSuccess) {
      console.log('(unexpected — this should have been rejected before the deadline!)');
    } else {
      console.log('This is correct: deadline has passed, requester reclaimed funds.');
    }
  } catch (err) {
    console.log('Refund transaction REJECTED by the network:', err.message);
    if (!expectSuccess) {
      console.log('This is correct: tx.time >= deadline is not yet true, so the covenant');
      console.log('refuses the refund path — exactly as the contract requires.');
    } else {
      console.log('(unexpected — the deadline should have passed by now)');
    }
  }
}

async function cmdFundAttackTask() {
  const requester = loadRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { attackDeadline } = loadOrCreateState();
  await fundOne('label-500-attack-test', attackDeadline, requester, provider, 'Attack-test');
}

async function cmdTestLowScoreAttack() {
  const requester = loadRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { attackDeadline } = loadOrCreateState();
  const contract = contractFor('label-500-attack-test', attackDeadline, requester.pub, provider);
  const taskId = hash160(utf8ToBin('label-500-attack-test'));

  const utxos = await provider.getUtxos(contract.address);
  if (utxos.length === 0) {
    console.log('No funds at the attack-test covenant — run `fund-attack-task` first.');
    return;
  }

  const badScore = 40;
  const { scoreByte, signature } = signAttestation(oracle.priv, taskId, badScore);
  console.log(`Oracle (mis)signed an attestation for a ${badScore}% score (below the ${THRESHOLD}% threshold).`);

  const workerAddr = addr(worker.pub);
  const workerSig = new SignatureTemplate(worker.priv);
  const utxo = utxos[0];

  const builder = new TransactionBuilder({ provider })
    .addInput(utxo, contract.unlock.release(workerSig, signature, scoreByte))
    .addOutput({ to: workerAddr, amount: utxo.satoshis - 1000n });

  try {
    const tx = await builder.send();
    console.log('UNEXPECTED: low-score release was accepted! txid:', tx.txid);
    console.log('This would be a real bug — the threshold check did not hold.');
  } catch (err) {
    console.log('Release REJECTED by the network:', err.message);
    console.log('Correct — even with a validly-signed oracle attestation, the covenant');
    console.log('itself enforces `score >= threshold` on-chain and blocks the payout.');
  }
}

async function cmdTestWrongSignerAttack() {
  const requester = loadRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { attackDeadline } = loadOrCreateState();
  const contract = contractFor('label-500-attack-test', attackDeadline, requester.pub, provider);
  const taskId = hash160(utf8ToBin('label-500-attack-test'));

  const utxos = await provider.getUtxos(contract.address);
  if (utxos.length === 0) {
    console.log('No funds at the attack-test covenant — run `fund-attack-task` first.');
    return;
  }

  const { scoreByte, signature } = signAttestation(oracle.priv, taskId, 95);
  console.log('Oracle correctly signed a 95% attestation.');

  const impostorPriv = generatePrivateKey();
  const impostorSig = new SignatureTemplate(impostorPriv);
  const impostorAddr = publicKeyToP2pkhCashAddress({
    publicKey: secp256k1.derivePublicKeyCompressed(impostorPriv),
    prefix: 'bchtest',
  }).address;

  console.log('Attempting release as an impostor, not the real worker...');

  const utxo = utxos[0];
  const builder = new TransactionBuilder({ provider })
    .addInput(utxo, contract.unlock.release(impostorSig, signature, scoreByte))
    .addOutput({ to: impostorAddr, amount: utxo.satoshis - 1000n });

  try {
    const tx = await builder.send();
    console.log('UNEXPECTED: impostor release was accepted! txid:', tx.txid);
  } catch (err) {
    console.log('Release REJECTED by the network:', err.message);
    console.log('Correct — checkSig(workerSig, workerPK) fails for anyone who is not');
    console.log('the actual worker, even with a perfectly valid oracle attestation.');
  }
}

async function cmdStatus() {
  const requester = loadRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { refundDeadline, attackDeadline } = loadOrCreateState();
  const refundContract = contractFor('label-500-refund-test', refundDeadline, requester.pub, provider);
  const attackContract = contractFor('label-500-attack-test', attackDeadline, requester.pub, provider);

  const [reqUtxos, refundUtxos, attackUtxos] = await Promise.all([
    provider.getUtxos(addr(requester.pub)),
    provider.getUtxos(refundContract.address),
    provider.getUtxos(attackContract.address),
  ]);

  const sum = (us) => us.reduce((s, u) => s + u.satoshis, 0n);
  console.log('Requester      :', addr(requester.pub), '—', sum(reqUtxos), 'sats');
  console.log('Refund covenant:', refundContract.address, '—', sum(refundUtxos), 'sats');
  console.log('Attack covenant:', attackContract.address, '—', sum(attackUtxos), 'sats');
  console.log();
  const now = Math.floor(Date.now() / 1000);
  console.log('Refund deadline:', new Date(refundDeadline * 1000).toISOString(), refundDeadline <= now ? '(passed)' : `(in ${refundDeadline - now}s)`);
}

const commands = {
  'fund-refund-task': cmdFundRefundTask,
  'test-early-refund': cmdTestEarlyRefund,
  'test-refund': cmdTestRefund,
  'fund-attack-task': cmdFundAttackTask,
  'test-low-score-attack': cmdTestLowScoreAttack,
  'test-wrong-signer-attack': cmdTestWrongSignerAttack,
  status: cmdStatus,
};

const cmd = process.argv[2];
if (!commands[cmd]) {
  console.log('Usage: node scripts/chipnet-hardening-test.mjs <' + Object.keys(commands).join('|') + '>');
  process.exit(1);
}

commands[cmd]().catch((err) => {
  console.error('Error:', err.message || err);
  process.exit(1);
});
