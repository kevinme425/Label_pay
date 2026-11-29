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

export const GOLD_STANDARD = [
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
