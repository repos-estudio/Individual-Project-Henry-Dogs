require("dotenv").config();
const { Sequelize } = require("sequelize");

const {
  DATABASE_URL,
  DB_USER,
  DB_PASSWORD,
  DB_HOST = "localhost",
  DB_NAME = "dogs",
  DB_PORT = 5432,
} = process.env;

const isLocalHost = DB_HOST === "localhost" || DB_HOST === "127.0.0.1";
const useSSL =
  process.env.DB_SSL !== undefined && process.env.DB_SSL !== ""
    ? process.env.DB_SSL === "true"
    : Boolean(DATABASE_URL) || !isLocalHost;

const sequelizeOptions = {
  dialect: "postgres",
  logging: false, // set to console.log to see the raw SQL queries
  native: false, // lets Sequelize know we can use pg-native for ~30% more speed
  dialectOptions: useSSL
    ? { ssl: { require: true, rejectUnauthorized: false } }
    : {},
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
};

const sequelize = DATABASE_URL
  ? new Sequelize(DATABASE_URL, sequelizeOptions)
  : new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
      ...sequelizeOptions,
      host: DB_HOST,
      port: Number(DB_PORT) || 5432,
    });

// Imports explícitos para que empaquetadores como Vercel incluyan todos los modelos.
const modelDefiners = [
  require("./models/Dog"),
  require("./models/Temperament"),
];

// Inyectamos la conexión (sequelize) a todos los modelos
modelDefiners.forEach((model) => model(sequelize));
let entries = Object.entries(sequelize.models);
let capsEntries = entries.map((entry) => [
  entry[0][0].toUpperCase() + entry[0].slice(1),
  entry[1],
]);
sequelize.models = Object.fromEntries(capsEntries);

const { Dog, Temperament } = sequelize.models;

Dog.belongsToMany(Temperament, {
  through: "dog_temperament",
  timestamps: false,
});
Temperament.belongsToMany(Dog, {
  through: "dog_temperament",
  timestamps: false,
});

// force: false evita borrar los datos cada vez que el servidor arranca o despierta.
let syncPromise;
const syncDatabase = () => {
  if (!syncPromise) {
    syncPromise = sequelize.sync({ force: false }).catch((error) => {
      syncPromise = null;
      throw error;
    });
  }
  return syncPromise;
};

module.exports = {
  ...sequelize.models, // para poder importar los modelos: const { Dog, Temperament } = require('./db.js');
  conn: sequelize,
  syncDatabase,
};
