import { Contract } from 'cashscript';
import { hash160, hexToBin, utf8ToBin } from '@bitauth/libauth';
import artifact from './contracts/TaskEscrow.json';
import demoKeys from './demo-keys.public.json';

const WORKER_PK = hexToBin(demoKeys.workerPK);
const ORACLE_PK = hexToBin(demoKeys.oraclePK);

export function buildCovenant({ requesterPubkey, taskLabel, threshold, deadlineUnix, network = 'chipnet' }) {
  const taskId = hash160(utf8ToBin(taskLabel));
  const contract = new Contract(
    artifact,
    [WORKER_PK, requesterPubkey, ORACLE_PK, taskId, BigInt(threshold), BigInt(deadlineUnix)],
    { provider: { network } },
  );
  return { contract, taskId, workerPK: WORKER_PK, oraclePK: ORACLE_PK };
}
