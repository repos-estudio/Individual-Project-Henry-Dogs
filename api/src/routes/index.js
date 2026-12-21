const { Router } = require("express");
const axios = require("axios");
const { Dog, Temperament } = require("../db.js");
const { dbFormat, apiFormat } = require("../controllers/controllers");
const { Op } = require("sequelize");

const router = Router();

// La caché evita consultar la API externa en cada clic cuando la instancia está caliente.
let breedsCache = { data: null, expiresAt: 0 };

function getBreedsApiUrl() {
  const baseUrl = process.env.API || "https://api.thedogapi.com/v1/breeds";
  const apiKey = process.env.API_KEY;

  if (!apiKey || baseUrl.includes("api_key=")) return baseUrl;
  return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}api_key=${encodeURIComponent(apiKey)}`;
}

async function fetchApiBreeds() {
  if (breedsCache.data && Date.now() < breedsCache.expiresAt) {
    return breedsCache.data;
  }

  const response = await axios.get(getBreedsApiUrl(), { timeout: 15000 });
  breedsCache = { data: response.data, expiresAt: Date.now() + 5 * 60 * 1000 };
  return response.data;
}

router.get("/search", async (req, res, next) => {
  const { name } = req.query;
  try {
    const apiDog = await fetchApiBreeds();
    const dbDog = await Dog.findAll({
      where: { name: { [Op.iLike]: `${name || ""}%` } },
      include: Temperament,
    });

    const dbValidated = await dbFormat(dbDog);
    const apiValidated = await apiFormat(apiDog);

    const dogPack = await apiValidated.concat(dbValidated);

    if (!name) {
      return res.send(dogPack);
    }
    const dog = dogPack.filter((d) =>
      d.name.toLowerCase().includes(name.toLowerCase())
    );

    return res.status(200).send(dog);
  } catch (error) {
    next(error);
  }
});

router.get("/dogs", async (req, res, next) => {
  try {
    const apiDog = await fetchApiBreeds();
    const dbDog = await Dog.findAll({ include: Temperament });

    const dbValidated = await dbFormat(dbDog);
    const apiValidated = await apiFormat(apiDog);

    const dogPack = await apiValidated.concat(dbValidated);

    res.json(dogPack);
  } catch (error) {
    next(error);
  }
});

router.post("/dogs", async (req, res) => {
  const { name, minHeight, maxHeight, minWeight, maxWeight, temperament } =
    req.body;
  if (!name || !minHeight || !maxHeight || !minWeight || !maxWeight) {
    return res.status(400).send({ msg: "Falta enviar datos obligatorios" });
  }
  try {
    const dog = await Dog.create(req.body);

    const tempDb = await Temperament.findAll({
      where: { id: temperament || [] },
    });

    await dog.setTemperaments(tempDb);

    return res.status(201).send({ msg: "Perro creado correctamente" });
  } catch (error) {
    console.log(error);
    const status = error.name && error.name.startsWith("Sequelize") ? 400 : 500;
    return res.status(status).send({
      msg: error.message || "No se pudo crear el perro",
    });
  }
});

router.get("/temperaments", async (req, res, next) => {
  try {
    const temperaments = await fetchApiBreeds();
    const tempFormat = temperaments.map((t) => t.temperament);
    const singleTemps = tempFormat
      .filter((r) => r != null)
      .flatMap((e) => e.split(", "));

    let finalTemps = singleTemps.reduce((a, e) => {
      if (!a.find((d) => d == e)) a.push(e);
      return a;
    }, []);

    finalTemps = finalTemps.filter(Boolean).map((t) => {
      return { name: t };
    });

    const allTemps = await Temperament.findAll();

    if (allTemps.length === 0) {
      await Temperament.bulkCreate(finalTemps, { ignoreDuplicates: true });
    }
    const temper = await Temperament.findAll();

    res.send(temper);
  } catch (error) {
    next(error);
  }
});

router.get("/dogs/:idRaza", async (req, res, next) => {
  const { idRaza } = req.params;
  if (!idRaza) {
    return res.status(400).send({ msg: "Falta enviar datos obligatorios" });
  }
  try {
    const apiDog = await fetchApiBreeds();
    const dbDog = await Dog.findAll({ include: Temperament });

    const dbValidated = await dbFormat(dbDog);
    const apiValidated = await apiFormat(apiDog);

    const dogPack = await dbValidated.concat(apiValidated);

    const dog = dogPack.filter((d) => d.id == idRaza);

    return res.status(200).send(dog);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
