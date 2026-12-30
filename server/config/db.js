import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';
import { initializeCollections } from '../controllers/claimController.js';
import { EMBEDDING_MODEL } from '../lib/claimAnalysis.js';

dotenv.config();

const mongoUri = process.env.MONGODB_ATLAS_URI;
let client, db, vehicleDamageCollection, unhandledClaimsCollection;

const connectDB = async () => {
  try {
    // Connexion MongoDB
    client = await MongoClient.connect(mongoUri);
    console.log('✅ Connected to MongoDB Atlas');
    
    // Initialisation de la base de données et des collections
    db = client.db(process.env.DB_NAME);
    vehicleDamageCollection = db.collection(process.env.VEHICLE_DAMAGE_COLLECTION_NAME);
    unhandledClaimsCollection = db.collection(process.env.UNHANDLED_CLAIMS_COLLECTION_NAME);
    
    // Initialiser les collections dans le contrôleur
    await initializeCollections(db, vehicleDamageCollection, unhandledClaimsCollection);
    
    await warnIfStaleEmbeddings();

    return client;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    throw error;
  }
};

// Vectors from another model can have the same size: searches would then return
// meaningless results without any error.
const warnIfStaleEmbeddings = async () => {
  const stale = await vehicleDamageCollection.countDocuments({
    embedding_model: { $ne: EMBEDDING_MODEL() },
  });
  if (stale > 0) {
    console.warn(
      `⚠️  ${stale} claims were not embedded with ${EMBEDDING_MODEL()}: search results will be wrong. Re-import the dataset (see README).`
    );
  }
};

const getDB = () => db;
const getVehicleDamageCollection = () => vehicleDamageCollection;
const getUnhandledClaimsCollection = () => unhandledClaimsCollection;

export { 
  connectDB, 
  getDB, 
  getVehicleDamageCollection, 
  getUnhandledClaimsCollection 
};
export default connectDB;
