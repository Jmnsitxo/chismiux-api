// Conexión a MongoDB con el driver oficial
require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.DB_NAME || 'chismiux';

const client = new MongoClient(uri);
let db = null;

async function connectDB() {
  if (db) return db;
  await client.connect();
  db = client.db(dbName);
  // Verifica que el servidor responde
  await db.command({ ping: 1 });
  console.log(`✔ Conectado a MongoDB en ${uri} (base de datos: ${dbName})`);
  return db;
}

function getDB() {
  if (!db) throw new Error('La base de datos no está conectada. Llama primero a connectDB().');
  return db;
}

async function closeDB() {
  await client.close();
  db = null;
}

module.exports = { connectDB, getDB, closeDB, client };
