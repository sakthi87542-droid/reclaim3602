import { Claim } from '../models/index.js';

/**
 * Rule-based fraud risk assessment.
 * Indicators NEVER auto-reject a claim — they flag the claim for human review.
 */
export async function assessClaimRisk({ claimantId, foundItemId, ownershipStatement, verificationAnswers = [] }) {
  const flags = [];
  let riskScore = 0;

  const last7Days = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentClaims = await Claim.find({
    claimantId,
    createdAt: { $gte: last7Days },
  });

  if (recentClaims.length >= 3) {
    riskScore += 30;
    flags.push('High claim velocity: 3+ claims submitted in the last 7 days.');
  }

  const duplicateForItem = await Claim.findOne({ claimantId, foundItemId });
  if (duplicateForItem) {
    riskScore += 45;
    flags.push('Duplicate claim attempt detected for the same found item.');
  }

  const rejectedCount = await Claim.countDocuments({ claimantId, status: 'rejected' });
  if (rejectedCount >= 2) {
    riskScore += 25;
    flags.push(`Account has ${rejectedCount} previously rejected ownership claims.`);
  }

  if (!ownershipStatement || ownershipStatement.trim().length < 25) {
    riskScore += 15;
    flags.push('Ownership statement is unusually brief (< 25 characters).');
  }

  const blankAnswers = verificationAnswers.filter((a) => !a.answer || a.answer.trim().length < 3).length;
  if (verificationAnswers.length > 0 && blankAnswers > 0) {
    riskScore += 20;
    flags.push(`${blankAnswers} private verification question(s) contain minimal detail.`);
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 55 ? 'high' : riskScore >= 25 ? 'medium' : 'low';

  return { riskScore, riskLevel, riskFlags: flags };
}
