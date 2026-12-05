const { MongoClient } = require('mongodb');
require('dotenv').config();

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DB || 'lol_support_advisor';
const champions = [
  { _id: 'support_lulu', name: 'Lulu', role: 'Support', archetypes: { engage: 2, poke: 4, disengage: 5 } },
  { _id: 'support_nautilus', name: 'Nautilus', role: 'Support', archetypes: { engage: 5, poke: 1, disengage: 4 } },
  { _id: 'support_alistar', name: 'Alistar', role: 'Support', archetypes: { engage: 4, poke: 1, disengage: 5 } },
  { _id: 'support_nami', name: 'Nami', role: 'Support', archetypes: { engage: 3, poke: 3, disengage: 4 } },
  { _id: 'support_seraphine', name: 'Seraphine', role: 'Support', archetypes: { engage: 3, poke: 5, disengage: 3 } },
  { _id: 'support_pyke', name: 'Pyke', role: 'Support', archetypes: { engage: 5, poke: 2, disengage: 3 } },
  { _id: 'adc_kaisa', name: 'Kai’Sa', role: 'ADC', traits: { tradeStyle: 4, earlyLane: 2 } },
  { _id: 'adc_jhin', name: 'Jhin', role: 'ADC', traits: { tradeStyle: 3, earlyLane: 4 } },
  { _id: 'adc_samira', name: 'Samira', role: 'ADC', traits: { tradeStyle: 5, earlyLane: 5 } },
  { _id: 'adc_lucian', name: 'Lucian', role: 'ADC', traits: { tradeStyle: 2, earlyLane: 5 } },
  { _id: 'adc_ezreal', name: 'Ezreal', role: 'ADC', traits: { tradeStyle: 3, earlyLane: 3 } },
  { _id: 'adc_smolder', name: 'Smolder', role: 'ADC', traits: { tradeStyle: 1, earlyLane: 1 } },
  { _id: 'jungle_sejuani', name: 'Sejuani', role: 'Jungle', traits: { cc: 5, damage: 2 } },
  { _id: 'jungle_skarner', name: 'Skarner', role: 'Jungle', traits: { cc: 4, damage: 1 } },
  { _id: 'jungle_viego', name: 'Viego', role: 'Jungle', traits: { cc: 2, damage: 4 } },
  { _id: 'jungle_nidalee', name: 'Nidalee', role: 'Jungle', traits: { cc: 1, damage: 5 } },
  { _id: 'jungle_vi', name: 'Vi', role: 'Jungle', traits: { cc: 4, damage: 3 } },
  { _id: 'jungle_xinzhao', name: 'Xin Zhao', role: 'Jungle', traits: { cc: 3, damage: 3 } }
];

async function main() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  await db.collection('champions').deleteOne({ _id: 'jungle_ivern' });
  await db.collection('champions').bulkWrite(champions.map((champion) => ({
    updateOne: { filter: { _id: champion._id }, update: { $set: champion }, upsert: true }
  })));
  await db.collection('criteria').updateOne(
    { _id: 'support_recommendation_v1' },
    { $set: {
      _id: 'support_recommendation_v1',
      label: 'Wybór supporta',
      items: [
        { key: 'allyAdc', label: 'Synergia z sojuszniczym ADC' },
        { key: 'allyJungler', label: 'Synergia z sojuszniczym junglerem' },
        { key: 'enemySupport', label: 'Skuteczność przeciwko przeciwnemu supportowi' },
        { key: 'enemyAdc', label: 'Skuteczność przeciwko przeciwnemu ADC' }
      ]
    } },
    { upsert: true }
  );
  await db.collection('archetypes').bulkWrite([
    { _id: 'engage', role: 'Support', description: 'Rozpoczynanie walki i wymuszanie starć.' },
    { _id: 'poke', role: 'Support', description: 'Nękanie przeciwników z dystansu.' },
    { _id: 'disengage', role: 'Support', description: 'Przerywanie inicjacji i osłanianie sojuszników.' },
    { _id: 'trade_style', role: 'ADC', description: 'Preferowany styl wymiany: częste krótkie nękanie do zdecydowanych wejść.' },
    { _id: 'early_lane', role: 'ADC', description: 'Siła postaci we wczesnej fazie linii.' },
    { _id: 'cc_damage', role: 'Jungle', description: 'Kontrola tłumu i obrażenia junglera.' }
  ].map((item) => ({ updateOne: { filter: { _id: item._id }, update: { $set: item }, upsert: true } })));
  await db.collection('rating_scales').updateOne(
    { _id: 'scale_1_5' },
    { $set: { _id: 'scale_1_5', min: 1, max: 5, labels: { 1: 'bardzo nisko', 2: 'nisko', 3: 'umiarkowanie', 4: 'wysoko', 5: 'bardzo wysoko' }, note: 'Szczegółowe definicje cech znajdują się w docs/model-assumptions.md.' } },
    { upsert: true }
  );
  await db.collection('matchup_rules').updateOne(
    { _id: 'rules_v1' },
    { $set: {
      _id: 'rules_v1', version: 1,
      supportVsSupport: { engage: { engage: 3, poke: 5, disengage: 1 }, poke: { engage: 1, poke: 3, disengage: 5 }, disengage: { engage: 5, poke: 1, disengage: 3 } },
      enemyAdc: 'Oceny dopasowania archetypów do ADC są odwracane: 1↔5, 2↔4, 3 pozostaje 3.',
      status: 'założenie modelu do weryfikacji zespołowej'
    } },
    { upsert: true }
  );
  await db.collection('decision_profiles').updateOne(
    { _id: 'support_selection_v1' },
    { $set: { _id: 'support_selection_v1', criteria: ['allyAdc', 'allyJungler', 'enemySupport', 'enemyAdc'], defaultCriteriaComparisons: 'równa ważność; użytkownik ustala preferencje w interfejsie' } },
    { upsert: true }
  );
  await db.collection('data_sources').updateOne(
    { _id: 'team_ratings' },
    { $set: { _id: 'team_ratings', type: 'expert_opinion', description: 'Oceny eksperckie Huberta i Piotra, graczy i trenerów League of Legends. Szczegółowe uzasadnienie i metoda uzgodnienia ocen są opisane w sprawozdaniu.', status: 'expert_assessment' } },
    { upsert: true }
  );
  await db.collection('ahp_matrices').updateOne(
    { _id: 'initial_state' }, { $setOnInsert: { _id: 'initial_state', note: 'Macierze porównań są tworzone i zapisywane przy kolejnych analizach.' } }, { upsert: true }
  );
  await db.collection('sensitivity_analyses').updateOne(
    { _id: 'project_scope' }, { $setOnInsert: { _id: 'project_scope', note: 'Zestaw analiz wrażliwości będzie dopisywany w kolejnej iteracji aplikacji.' } }, { upsert: true }
  );
  await db.collection('criteria').createIndex({ label: 1 }, { name: 'criteria_label' });
  await db.collection('analyses').createIndex({ createdAt: -1 }, { name: 'analyses_recent_first' });
  await db.collection('champions').createIndex({ role: 1, name: 1 }, { name: 'champions_by_role_name' });
  console.log(`Seeded ${champions.length} champions and the AHP criteria into ${dbName}.`);
  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
