import { GoogleGenerativeAI } from '@google/generative-ai';
import { env, isGeminiConfigured } from '../config/env.js';
import { LostItem, FoundItem, Match } from '../models/index.js';
import { createNotification } from './auditService.js';

// Configurable matching weights (must sum to ~100)
const WEIGHTS = {
  category: 22,
  name: 20,
  description: 20,
  colour: 10,
  brand: 10,
  location: 10,
  date: 8,
};

function tokenize(str = '') {
  return new Set(
    str
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccardSimilarity(a = '', b = '') {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function computeHeuristicScore(lost, found) {
  const categoryScore = lost.category === found.category ? 100 : 0;
  const nameSim = jaccardSimilarity(lost.itemName, found.itemName);
  const nameScore = Math.round(nameSim * 100);
  const descSim = jaccardSimilarity(lost.description, found.description);
  const descriptionScore = Math.round(descSim * 100);

  let colourScore = 0;
  if (lost.colour && found.colour) {
    const lc = lost.colour.toLowerCase();
    const fc = found.colour.toLowerCase();
    colourScore = lc === fc ? 100 : lc.includes(fc) || fc.includes(lc) ? 75 : 0;
  }

  let brandScore = 0;
  if (lost.brand && found.brand) {
    const lb = lost.brand.toLowerCase();
    const fb = found.brand.toLowerCase();
    brandScore = lb === fb ? 100 : lb.includes(fb) || fb.includes(lb) ? 80 : 0;
  }

  const locationSim = jaccardSimilarity(lost.lastSeenLocation, found.foundLocation);
  const locationScore = Math.round(locationSim * 100);

  const dayDiff = Math.abs((new Date(found.foundDate) - new Date(lost.lostDate)) / (1000 * 60 * 60 * 24));
  const dateScore = dayDiff <= 1 ? 100 : dayDiff <= 3 ? 85 : dayDiff <= 7 ? 65 : dayDiff <= 14 ? 40 : dayDiff <= 30 ? 20 : 5;

  const weighted =
    (categoryScore * WEIGHTS.category +
      nameScore * WEIGHTS.name +
      descriptionScore * WEIGHTS.description +
      colourScore * WEIGHTS.colour +
      brandScore * WEIGHTS.brand +
      locationScore * WEIGHTS.location +
      dateScore * WEIGHTS.date) /
    100;

  const score = Math.min(99, Math.max(0, Math.round(weighted)));
  const reasons = [];
  if (categoryScore === 100) reasons.push(`same category (${lost.category})`);
  if (brandScore >= 80) reasons.push(`matching brand (${found.brand})`);
  if (colourScore >= 75) reasons.push(`similar colour (${found.colour})`);
  if (locationScore >= 40) reasons.push('nearby location');
  if (dateScore >= 65) reasons.push('close timeframe');
  if (nameScore >= 40 || descriptionScore >= 30) reasons.push('strong description similarity');

  const explanation = reasons.length
    ? `Potential match based on ${reasons.join(', ')}. Confidence is an AI estimate — ownership must be verified by authorised staff.`
    : 'Partial attribute overlap detected. Staff review recommended before approving any claim.';

  return {
    score,
    scoreBreakdown: {
      imageScore: 0,
      nameScore,
      descriptionScore,
      categoryScore,
      colourScore,
      brandScore,
      locationScore,
      dateScore,
    },
    explanation,
    matchingEngine: 'hybrid_heuristic',
  };
}

async function enhanceWithGemini(lost, found, heuristic) {
  if (!isGeminiConfigured()) return heuristic;
  try {
    const genAI = new GoogleGenerativeAI(env.geminiApiKey);
    const model = genAI.getGenerativeModel({ model: env.geminiModel });
    const prompt = `You are the ReClaim 360 AI lost-and-found matching engine.
Compare these two reports carefully and respond with ONLY valid JSON (no markdown fences):
{"score": <integer 0-100>, "imageScore": <integer 0-100>, "explanation": "<concise 1-2 sentence explanation without revealing private/sensitive details>"}

LOST ITEM:
Name: ${lost.itemName}
Category: ${lost.category}
Brand: ${lost.brand || 'Unknown'}
Colour: ${lost.colour || 'Unknown'}
Location: ${lost.lastSeenLocation}
Date: ${new Date(lost.lostDate).toDateString()}
Description: ${lost.description}

FOUND ITEM:
Name: ${found.itemName}
Category: ${found.category}
Brand: ${found.brand || 'Unknown'}
Colour: ${found.colour || 'Unknown'}
Location: ${found.foundLocation}
Date: ${new Date(found.foundDate).toDateString()}
Description: ${found.description}

Important: Do NOT claim certainty of ownership. Describe observable similarity only.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim().replace(/^```json\s*|\s*```$/g, '');
    const parsed = JSON.parse(text);
    const blendedScore = Math.min(99, Math.max(0, Math.round(parsed.score * 0.65 + heuristic.score * 0.35)));
    return {
      score: blendedScore,
      scoreBreakdown: {
        ...heuristic.scoreBreakdown,
        imageScore: Number(parsed.imageScore) || 0,
      },
      explanation: parsed.explanation || heuristic.explanation,
      matchingEngine: 'gemini',
    };
  } catch (err) {
    console.warn('[Matching] Gemini fallback to heuristic:', err.message);
    return heuristic;
  }
}

export async function runMatchingForLostItem(lostItemId) {
  const lost = await LostItem.findById(lostItemId);
  if (!lost || lost.status === 'recovered' || lost.status === 'closed') return [];

  const candidates = await FoundItem.find({
    status: { $in: ['reported', 'in_custody', 'claim_pending'] },
  }).limit(40);

  const savedMatches = [];
  for (const found of candidates) {
    const heuristic = computeHeuristicScore(lost, found);
    if (heuristic.score < 32 && lost.category !== found.category) continue;
    const analysis = heuristic.score >= 40 ? await enhanceWithGemini(lost, found, heuristic) : heuristic;
    if (analysis.score < 35) continue;

    const match = await Match.findOneAndUpdate(
      { lostItemId: lost._id, foundItemId: found._id },
      {
        $set: {
          lostOwnerId: lost.userId,
          score: analysis.score,
          scoreBreakdown: analysis.scoreBreakdown,
          explanation: analysis.explanation,
          matchingEngine: analysis.matchingEngine,
          flaggedForStaffReview: analysis.score >= 45 && analysis.score < 70,
        },
      },
      { upsert: true, new: true }
    );
    savedMatches.push(match);

    if (analysis.score >= 55) {
      await createNotification({
        userId: lost.userId,
        type: 'ai_match',
        title: 'Potential AI Match Found',
        message: `Your lost item "${lost.itemName}" matched "${found.itemName}" (${analysis.score}% confidence).`,
        link: '/dashboard/matches',
        metadata: { matchId: match._id, score: analysis.score },
      });
    }
  }

  if (savedMatches.length > 0 && lost.status === 'open') {
    lost.status = 'matched';
    await lost.save();
  }
  return savedMatches;
}

export async function runMatchingForFoundItem(foundItemId) {
  const found = await FoundItem.findById(foundItemId);
  if (!found || found.status === 'recovered' || found.status === 'archived') return [];

  const candidates = await LostItem.find({
    status: { $in: ['open', 'matched'] },
  }).limit(40);

  const savedMatches = [];
  for (const lost of candidates) {
    const heuristic = computeHeuristicScore(lost, found);
    if (heuristic.score < 32 && lost.category !== found.category) continue;
    const analysis = heuristic.score >= 40 ? await enhanceWithGemini(lost, found, heuristic) : heuristic;
    if (analysis.score < 35) continue;

    const match = await Match.findOneAndUpdate(
      { lostItemId: lost._id, foundItemId: found._id },
      {
        $set: {
          lostOwnerId: lost.userId,
          score: analysis.score,
          scoreBreakdown: analysis.scoreBreakdown,
          explanation: analysis.explanation,
          matchingEngine: analysis.matchingEngine,
          flaggedForStaffReview: analysis.score >= 45 && analysis.score < 70,
        },
      },
      { upsert: true, new: true }
    );
    savedMatches.push(match);

    if (analysis.score >= 55) {
      lost.status = lost.status === 'open' ? 'matched' : lost.status;
      await lost.save();
      await createNotification({
        userId: lost.userId,
        type: 'ai_match',
        title: 'New Potential AI Match',
        message: `A newly found item "${found.itemName}" may match your lost report "${lost.itemName}" (${analysis.score}%).`,
        link: '/dashboard/matches',
        metadata: { matchId: match._id, score: analysis.score },
      });
    }
  }
  return savedMatches;
}
