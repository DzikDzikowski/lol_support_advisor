const path = require('node:path');
require('dotenv').config();
const express = require('express');
const { MongoClient } = require('mongodb');
const { aggregate, eigenWeights, makePairwise, matrixFromUpper } = require('./src/ahp');

const PORT = Number(process.env.PORT || 3000);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.MONGODB_DB || 'lol_support_advisor';
function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function weightedFit(support, fit) {
  const types = ['engage', 'poke', 'disengage'];
  const denominator = types.reduce((sum, type) => sum + support.archetypes[type], 0);
  return types.reduce((sum, type) => sum + support.archetypes[type] * fit[type], 0) / denominator;
}

function allyAdcFit(adc) {
  const style = adc.traits.tradeStyle;
  const lane = adc.traits.earlyLane;
  return {
    engage: mean([style, lane]),
    poke: mean([6 - style, lane]),
    disengage: mean([style, 6 - lane])
  };
}

const JUNGLE_CC = {
  engage: [3, 2, 2, 1, 1],
  poke: [1, 2, 3, 4, 5],
  disengage: [2, 2, 3, 4, 4]
};
const JUNGLE_DAMAGE = {
  engage: [1, 2, 3, 4, 5],
  poke: [5, 4, 3, 2, 1],
  disengage: [3, 3, 3, 3, 3]
};

function jungleFit(jungler) {
  const cc = jungler.traits.cc;
  const damage = jungler.traits.damage;
  return Object.fromEntries(['engage', 'poke', 'disengage'].map((type) => [
    type,
    mean([JUNGLE_CC[type][cc - 1], JUNGLE_DAMAGE[type][damage - 1]])
  ]));
}

const SUPPORT_MATCHUP = {
  engage: { engage: 3, poke: 5, disengage: 1 },
  poke: { engage: 1, poke: 3, disengage: 5 },
  disengage: { engage: 5, poke: 1, disengage: 3 }
};

function opponentSupportFit(support, enemy) {
  const enemyTypes = ['engage', 'poke', 'disengage'];
  const fit = {};
  for (const ownType of enemyTypes) {
    const weights = enemyTypes.map((enemyType) => enemy.archetypes[enemyType]);
    fit[ownType] = enemyTypes.reduce((sum, enemyType) => (
      sum + enemy.archetypes[enemyType] * SUPPORT_MATCHUP[ownType][enemyType]
    ), 0) / weights.reduce((sum, value) => sum + value, 0);
  }
  return weightedFit(support, fit);
}

function opponentAdcFit(support, enemy) {
  const allyFit = allyAdcFit(enemy);
  const inverse = Object.fromEntries(Object.entries(allyFit).map(([type, value]) => [type, 6 - value]));
  return weightedFit(support, inverse);
}

function buildRecommendation({ supports, allyAdc, allyJungler, enemyAdc, enemySupport, criteriaComparisons, alternativeComparisons }) {
  const criteria = [
    { key: 'allyAdc', label: 'Synergia z sojuszniczym ADC', scores: supports.map((support) => weightedFit(support, allyAdcFit(allyAdc))) },
    { key: 'allyJungler', label: 'Synergia z sojuszniczym junglerem', scores: supports.map((support) => weightedFit(support, jungleFit(allyJungler))) },
    { key: 'enemySupport', label: 'Skuteczność przeciwko przeciwnemu supportowi', scores: supports.map((support) => opponentSupportFit(support, enemySupport)) },
    { key: 'enemyAdc', label: 'Skuteczność przeciwko przeciwnemu ADC', scores: supports.map((support) => opponentAdcFit(support, enemyAdc)) }
  ];
  const criteriaMatrix = matrixFromUpper(criteria.length, criteriaComparisons);
  const criteriaResult = eigenWeights(criteriaMatrix);
  const criterionResults = criteria.map((criterion, index) => {
    const matrix = alternativeComparisons?.[criterion.key]
      ? matrixFromUpper(supports.length, alternativeComparisons[criterion.key])
      : makePairwise(criterion.scores);
    const result = eigenWeights(matrix);
    return {
      ...criterion,
      matrix,
      ...result,
      alternativeWeights: supports.map((support, supportIndex) => ({ id: support._id, name: support.name, weight: result.weights[supportIndex] }))
    };
  });
  const globalWeights = aggregate(criteriaResult.weights, criterionResults.map((criterion) => criterion.weights));
  const ranked = supports.map((support, index) => ({
    id: support._id,
    name: support.name,
    archetypes: support.archetypes,
    criteriaScores: Object.fromEntries(criterionResults.map((criterion) => [criterion.key, criterion.scores[index]])),
    globalScore: globalWeights[index]
  })).sort((a, b) => b.globalScore - a.globalScore);
  return {
    criteria: criterionResults.map(({ key, label, scores, matrix, weights, lambdaMax, ci, cr, alternativeWeights }) => ({ key, label, scores, matrix, weights, lambdaMax, ci, cr, alternativeWeights })),
    criteriaMatrix,
    criteriaWeights: criteriaResult.weights,
    criteriaConsistency: { lambdaMax: criteriaResult.lambdaMax, ci: criteriaResult.ci, cr: criteriaResult.cr },
    ranking: ranked
  };
}

async function main() {
  const mongoClient = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(__dirname, 'public')));
  let db;

  app.get('/api/health', (_req, res) => res.json({ ok: Boolean(db), database: DB_NAME }));
  app.get('/api/champions', async (_req, res) => {
    if (!db) return res.status(503).json({ error: 'MongoDB is not connected. Start MongoDB, then restart the app.' });
    const champions = await db.collection('champions').find({}).sort({ role: 1, name: 1 }).toArray();
    res.json(champions);
  });
  app.get('/api/analyses', async (_req, res) => {
    if (!db) return res.status(503).json({ error: 'MongoDB is not connected.' });
    const analyses = await db.collection('analyses').find({}).sort({ createdAt: -1 }).limit(12).toArray();
    res.json(analyses);
  });
  app.post('/api/recommendations', async (req, res) => {
    if (!db) return res.status(503).json({ error: 'MongoDB is not connected. Start MongoDB, then restart the app.' });
    const { allyAdcId, allyJunglerId, enemyAdcId, enemySupportId, criteriaComparisons, alternativeComparisons } = req.body || {};
    const ids = [allyAdcId, allyJunglerId, enemyAdcId, enemySupportId];
    if (ids.some((id) => !id)) return res.status(400).json({ error: 'Wybierz sojuszniczego ADC i junglera oraz przeciwnego ADC i supporta.' });
    const selected = await db.collection('champions').find({ _id: { $in: ids } }).toArray();
    const getById = (id) => selected.find((champion) => champion._id === id);
    const allyAdc = getById(allyAdcId);
    const allyJungler = getById(allyJunglerId);
    const enemyAdc = getById(enemyAdcId);
    const enemySupport = getById(enemySupportId);
    if (!allyAdc || allyAdc.role !== 'ADC' || !enemyAdc || enemyAdc.role !== 'ADC' || !allyJungler || allyJungler.role !== 'Jungle' || !enemySupport || enemySupport.role !== 'Support') {
      return res.status(400).json({ error: 'Wybrane postacie nie pasują do wymaganych ról.' });
    }
    const supports = await db.collection('champions').find({ role: 'Support', _id: { $ne: enemySupportId } }).sort({ name: 1 }).toArray();
    let calculation;
    try {
      calculation = buildRecommendation({ supports, allyAdc, allyJungler, enemyAdc, enemySupport, criteriaComparisons, alternativeComparisons });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    const matrixDoc = await db.collection('ahp_matrices').insertOne({
      createdAt: new Date(),
      criteriaMatrix: calculation.criteriaMatrix,
      criteriaWeights: calculation.criteriaWeights,
      criterionMatrices: calculation.criteria.map((criterion) => ({ key: criterion.key, matrix: criterion.matrix, weights: criterion.weights, cr: criterion.cr })),
      criteriaConsistency: calculation.criteriaConsistency
    });
    const analysis = {
      createdAt: new Date(),
      selection: { allyAdc: allyAdc.name, allyJungler: allyJungler.name, enemyAdc: enemyAdc.name, enemySupport: enemySupport.name },
      criteriaWeights: calculation.criteriaWeights,
      ranking: calculation.ranking,
      criteriaConsistency: calculation.criteriaConsistency,
      ahpMatricesId: matrixDoc.insertedId
    };
    const inserted = await db.collection('analyses').insertOne(analysis);
    res.json({ ...calculation, analysisId: inserted.insertedId.toString(), selection: analysis.selection });
  });

  app.listen(PORT, () => console.log(`Support AHP app listening at http://localhost:${PORT}`));
  mongoClient.connect().then(() => {
    db = mongoClient.db(DB_NAME);
    console.log(`Connected to MongoDB database "${DB_NAME}"`);
  }).catch((error) => {
    console.warn(`MongoDB connection unavailable: ${error.message}`);
    console.warn('The interface is available, but champion data and saved analyses need MongoDB.');
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

