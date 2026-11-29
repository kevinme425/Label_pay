// Day 4 proof: fund a real covenant and spend it via the release path, for
// free, on Chipnet (BCH's public test network) — instead of waiting on
// mainnet funds. Same contract, same oracle logic, same code paths as the
// real app; only the network and the money are fake.
//
// Usage:
//   node scripts/chipnet-test.mjs setup          — generate/show the test requester address
//   node scripts/chipnet-test.mjs fund-covenant  — lock test BCH into the covenant
//   node scripts/chipnet-test.mjs release        — worker submits, gets scored, claims the reward
//   node scripts/chipnet-test.mjs status         — show balances at each address
//
// Get free Chipnet coins at: https://tbch4.googol.cash/ (select "chipnet")

import { Contract, ElectrumNetworkProvider, SignatureTemplate } from 'cashscript';
import {
  generatePrivateKey,
  secp256k1,
  hash160,
  hexToBin,
  binToHex,
  utf8ToBin,
} from '@bitauth/libauth';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { scoreSubmission, signAttestation } from './oracle.mjs';

const ARTIFACT = JSON.parse(readFileSync('./artifacts/TaskEscrow.json', 'utf8'));
const DEMO_KEYS = JSON.parse(readFileSync('./demo-keys.secret.json', 'utf8'));
const CHIPNET_KEYS_PATH = './chipnet-keys.secret.json';
const STATE_PATH = './chipnet-task-state.json';

const TASK_LABEL = 'label-500-product-images-v1';
const THRESHOLD = 90n;
const FUND_SATS = 10000n; // small, well above dust, cheap on testnet

const worker = { priv: hexToBin(DEMO_KEYS.worker.priv), pub: hexToBin(DEMO_KEYS.worker.pub) };
const oracle = { priv: hexToBin(DEMO_KEYS.oracle.priv), pub: hexToBin(DEMO_KEYS.oracle.pub) };

function loadOrCreateRequester() {
  if (existsSync(CHIPNET_KEYS_PATH)) {
    const saved = JSON.parse(readFileSync(CHIPNET_KEYS_PATH, 'utf8'));
    return { priv: hexToBin(saved.priv), pub: hexToBin(saved.pub) };
  }
  const priv = generatePrivateKey();
  const pub = secp256k1.derivePublicKeyCompressed(priv);
  writeFileSync(CHIPNET_KEYS_PATH, JSON.stringify({ priv: binToHex(priv), pub: binToHex(pub) }, null, 2));
  return { priv, pub };
}

function loadOrCreateTaskState() {
  if (existsSync(STATE_PATH)) {
    return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  }
  const deadline = Math.floor(Date.now() / 1000) + 2 * 60 * 60; // 2h from first setup
  const state = { deadline };
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
  return state;
}

function buildContract(requesterPub, provider) {
  const taskId = hash160(utf8ToBin(TASK_LABEL));
  const { deadline } = loadOrCreateTaskState();
  return new Contract(
    ARTIFACT,
    [worker.pub, requesterPub, oracle.pub, taskId, THRESHOLD, BigInt(deadline)],
    { provider },
  );
}

async function cmdSetup() {
  const requester = loadOrCreateRequester();

  const { publicKeyToP2pkhCashAddress } = await import('@bitauth/libauth');
  const result = publicKeyToP2pkhCashAddress({ publicKey: requester.pub, prefix: 'bchtest' });

  console.log('--- Chipnet test requester ---');
  console.log('Address:', result.address);
  console.log();
  console.log('Fund this address with free Chipnet coins at:');
  console.log('  https://tbch4.googol.cash/  (select "chipnet")');
  console.log();
  console.log('Once funded, run: node scripts/chipnet-test.mjs fund-covenant');
}

async function cmdStatus() {
  const requester = loadOrCreateRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { publicKeyToP2pkhCashAddress } = await import('@bitauth/libauth');
  const reqAddr = publicKeyToP2pkhCashAddress({ publicKey: requester.pub, prefix: 'bchtest' }).address;
  const workerAddr = publicKeyToP2pkhCashAddress({ publicKey: worker.pub, prefix: 'bchtest' }).address;
  const contract = buildContract(requester.pub, provider);

  const [reqUtxos, workerUtxos, contractUtxos] = await Promise.all([
    provider.getUtxos(reqAddr),
    provider.getUtxos(workerAddr),
    provider.getUtxos(contract.address),
  ]);

  console.log('Requester  :', reqAddr, '—', sumSats(reqUtxos), 'sats');
  console.log('Worker     :', workerAddr, '—', sumSats(workerUtxos), 'sats');
  console.log('Covenant   :', contract.address, '—', sumSats(contractUtxos), 'sats');
}

function sumSats(utxos) {
  return utxos.reduce((sum, u) => sum + u.satoshis, 0n);
}

async function cmdFundCovenant() {
  const requester = loadOrCreateRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { publicKeyToP2pkhCashAddress } = await import('@bitauth/libauth');
  const reqAddr = publicKeyToP2pkhCashAddress({ publicKey: requester.pub, prefix: 'bchtest' }).address;

  const contract = buildContract(requester.pub, provider);
  console.log('Covenant address:', contract.address);

  const utxos = await provider.getUtxos(reqAddr);
  if (utxos.length === 0) {
    console.log();
    console.log(`No UTXOs at ${reqAddr} yet — fund it first via the faucet (see 'setup').`);
    return;
  }

  const FEE = 500n;
  const utxo = utxos[0];
  const changeSats = utxo.satoshis - FUND_SATS - FEE;

  const { TransactionBuilder } = await import('cashscript');
  const sigTemplate = new SignatureTemplate(requester.priv);

  const builder = new TransactionBuilder({ provider })
    .addInput(utxo, sigTemplate.unlockP2PKH())
    .addOutput({ to: contract.address, amount: FUND_SATS });

  if (changeSats > 546n) {
    builder.addOutput({ to: reqAddr, amount: changeSats });
  }

  const txDetails = await builder.send();
  console.log();
  console.log('Funding transaction sent!');
  console.log('txid:', txDetails.txid);
  console.log(`Covenant now holds ${FUND_SATS} sats, locked under taskId "${TASK_LABEL}".`);
  console.log('Check it: https://chipnet.imaginary.cash/tx/' + txDetails.txid);
}

async function cmdRelease() {
  const requester = loadOrCreateRequester();
  const provider = new ElectrumNetworkProvider('chipnet');
  const { publicKeyToP2pkhCashAddress } = await import('@bitauth/libauth');
  const workerAddr = publicKeyToP2pkhCashAddress({ publicKey: worker.pub, prefix: 'bchtest' }).address;

  const contract = buildContract(requester.pub, provider);
  const contractUtxos = await provider.getUtxos(contract.address);

  if (contractUtxos.length === 0) {
    console.log(`No funds at the covenant (${contract.address}) yet — run 'fund-covenant' first.`);
    return;
  }

  const taskId = hash160(utf8ToBin(TASK_LABEL));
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
  const submission = [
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
  ];

  const { score } = scoreSubmission(goldStandard, submission);
  console.log('Worker submission scored:', score + '%');

  if (score < Number(THRESHOLD)) {
    console.log('Below threshold — oracle refuses to attest, release aborted.');
    return;
  }

  const { scoreByte, signature } = signAttestation(oracle.priv, taskId, score);
  console.log('Oracle signed attestation for score', score);

  const workerSigTemplate = new SignatureTemplate(worker.priv);
  const { TransactionBuilder } = await import('cashscript');

  const utxo = contractUtxos[0];
  const FEE = 1000n;
  const payoutSats = utxo.satoshis - FEE;

  const builder = new TransactionBuilder({ provider })
    .addInput(utxo, contract.unlock.release(workerSigTemplate, signature, scoreByte))
    .addOutput({ to: workerAddr, amount: payoutSats });

  const txDetails = await builder.send();
  console.log();
  console.log('Release transaction sent!');
  console.log('txid:', txDetails.txid);
  console.log(`${payoutSats} sats released to worker at ${workerAddr}.`);
  console.log('Check it: https://chipnet.imaginary.cash/tx/' + txDetails.txid);
  console.log();
  console.log('This is the real release() path — oracle-attested score checked');
  console.log('on-chain via checkDataSig, threshold enforced by the covenant itself.');
}

const cmd = process.argv[2];
const commands = { setup: cmdSetup, status: cmdStatus, 'fund-covenant': cmdFundCovenant, release: cmdRelease };

if (!commands[cmd]) {
  console.log('Usage: node scripts/chipnet-test.mjs <setup|status|fund-covenant|release>');
  process.exit(1);
}

commands[cmd]().catch((err) => {
  console.error('Error:', err.message || err);
  process.exit(1);
});
