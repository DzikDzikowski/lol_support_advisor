use('lol_support_advisor');

db.createCollection('champions', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'name', 'role'], properties: { _id: { bsonType: 'string' }, name: { bsonType: 'string' }, role: { enum: ['Support', 'ADC', 'Jungle'] }, archetypes: { bsonType: 'object' }, traits: { bsonType: 'object' } } } } });
db.createCollection('criteria', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'label', 'items'], properties: { _id: { bsonType: 'string' }, label: { bsonType: 'string' }, items: { bsonType: 'array' } } } } });
db.createCollection('analyses', { validator: { $jsonSchema: { bsonType: 'object', required: ['createdAt', 'selection', 'ranking'], properties: { createdAt: { bsonType: 'date' }, selection: { bsonType: 'object' }, ranking: { bsonType: 'array' } } } } });
db.createCollection('archetypes', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'role', 'description'], properties: { _id: { bsonType: 'string' }, role: { bsonType: 'string' }, description: { bsonType: 'string' } } } } });
db.createCollection('rating_scales', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'min', 'max', 'labels'], properties: { _id: { bsonType: 'string' }, min: { bsonType: 'int' }, max: { bsonType: 'int' }, labels: { bsonType: 'object' } } } } });
db.createCollection('matchup_rules', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'version', 'supportVsSupport'], properties: { _id: { bsonType: 'string' }, version: { bsonType: 'int' }, supportVsSupport: { bsonType: 'object' } } } } });
db.createCollection('ahp_matrices', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id'], properties: { _id: { bsonType: ['string', 'objectId'] }, criterion: { bsonType: 'string' }, entries: { bsonType: 'array' }, criteriaMatrix: { bsonType: 'array' }, criterionMatrices: { bsonType: 'array' } } } } });
db.createCollection('data_sources', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'type', 'description'], properties: { _id: { bsonType: 'string' }, type: { bsonType: 'string' }, description: { bsonType: 'string' }, url: { bsonType: 'string' } } } } });
db.createCollection('decision_profiles', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id', 'criteria'], properties: { _id: { bsonType: 'string' }, criteria: { bsonType: 'array' } } } } });
db.createCollection('sensitivity_analyses', { validator: { $jsonSchema: { bsonType: 'object', required: ['_id'], properties: { _id: { bsonType: 'string' }, createdAt: { bsonType: 'date' }, results: { bsonType: 'array' } } } } });

db.champions.createIndex({ role: 1, name: 1 }, { name: 'champions_by_role_name' });
db.analyses.createIndex({ createdAt: -1 }, { name: 'analyses_recent_first' });
