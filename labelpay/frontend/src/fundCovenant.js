import { ElectrumNetworkProvider } from 'cashscript';
import { sourceOutputToRelay, transactionToHex } from '@wizardconnect/core/hdwalletv1-serialize';
import { cashAddressToLockingBytecode } from '@bitauth/libauth';

const DUST_LIMIT = 546n;
const FEE_SATS = 400n;

export async function fundCovenant({ manager, requesterAddress, covenantAddress, amountSats, network = 'chipnet' }) {
  const provider = new ElectrumNetworkProvider(network);
  const utxos = await provider.getUtxos(requesterAddress);

  if (utxos.length === 0) {
    throw new Error(`No UTXOs found for ${requesterAddress} — wallet needs funds first.`);
  }

  const target = amountSats + FEE_SATS;
  let collected = 0n;
  const selected = [];
  for (const utxo of utxos) {
    selected.push(utxo);
    collected += utxo.satoshis;
    if (collected >= target) break;
  }

  if (collected < target) {
    throw new Error(`Insufficient balance: have ${collected} sats, need ${target} sats.`);
  }

  const changeSats = collected - target;
  const inputs = selected.map((utxo) => ({ txid: utxo.txid, vout: utxo.vout }));
  const outputs = [
    { lockingBytecode: cashAddressToLockingBytecodeBytes(covenantAddress), valueSatoshis: amountSats },
  ];

  if (changeSats >= DUST_LIMIT) {
    outputs.push({
      lockingBytecode: cashAddressToLockingBytecodeBytes(requesterAddress),
      valueSatoshis: changeSats,
    });
  }

  const txHex = transactionToHex(inputs, outputs);
  const sourceOutputs = selected.map((utxo) =>
    sourceOutputToRelay({
      valueSatoshis: utxo.satoshis,
      lockingBytecode: cashAddressToLockingBytecodeBytes(requesterAddress),
    }),
  );

  return manager.signTransaction({
    transaction: { transaction: txHex, sourceOutputs, broadcast: true },
    inputPaths: selected.map(() => [0, 'receive', 0]),
  });
}

function cashAddressToLockingBytecodeBytes(address) {
  const result = cashAddressToLockingBytecode(address);
  if (typeof result === 'string') {
    throw new Error(`Invalid address ${address}: ${result}`);
  }
  return result.bytecode;
}
