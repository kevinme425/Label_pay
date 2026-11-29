// LabelPay oracle service.
//
// In production this would be a small HTTP service the frontend calls
// after a worker submits a batch. For the hackathon demo it's a plain
// module: score a submission, then sign the score into an attestation
// the covenant can verify with checkDataSig.
//
// Scoring is intentionally simple — exact-match agreement against a
// gold-standard label set. Judges score covenant correctness, not model
// sophistication, so there's no value in a heavier model here.

import { secp256k1, sha256 } from '@bitauth/libauth';

export function scoreSubmission(goldStandard, submission) {
  const goldMap = new Map(goldStandard.map((item) => [item.id, item.category]));

  let matches = 0;
  for (const item of submission) {
    if (goldMap.has(item.id) && goldMap.get(item.id) === item.category) {
      matches += 1;
    }
  }

  const score = Math.round((matches / goldStandard.length) * 100);
  return { score: Math.max(0, Math.min(100, score)), matches, total: goldStandard.length };
}

export function signAttestation(oraclePrivateKey, taskId, score) {
  if (score < 0 || score > 100) {
    throw new Error(`score out of range: ${score}`);
  }

  const scoreByte = new Uint8Array([score]);
  const message = new Uint8Array(taskId.length + 1);
  message.set(taskId, 0);
  message.set(scoreByte, taskId.length);

  // OP_CHECKDATASIG hashes its <msg> argument with a SINGLE SHA256
  // internally (not double like a normal tx sighash) — see BCH's
  // op_checkdatasig.md spec. The signature must be over that same
  // single-hash, or on-chain verification fails even though it looks
  // locally correct if you (wrongly) verify with hash256 on both sides.
  const messageHash = sha256.hash(message);
  const signature = secp256k1.signMessageHashSchnorr(oraclePrivateKey, messageHash);

  if (typeof signature === 'string') {
    throw new Error(`Oracle signing failed: ${signature}`);
  }

  return { scoreByte, message, signature };
}

export function verifyAttestation(oraclePublicKey, message, signature) {
  const messageHash = sha256.hash(message);
  return secp256k1.verifySignatureSchnorr(signature, oraclePublicKey, messageHash);
}
