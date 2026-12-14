// Rutas de prueba para consultar los documentos almacenados
const express = require('express');
const { getDB } = require('../config/db');

const router = express.Router();

// Oculta el autor de las publicaciones anónimas (nunca se envía al cliente)
function ocultarAutorAnonimo(pub) {
  if (pub.anonima) {
    const { usuario_id, ...resto } = pub;
    return { ...resto, autor: 'Anónimo' };
  }
  return pub;
}

// GET /api/test/ping -> verifica la conexión con MongoDB
router.get('/ping', async (req, res) => {
  try {
    const db = getDB();
    const r = await db.command({ ping: 1 });
    res.json({ conexion: r.ok === 1 ? 'OK' : 'ERROR', baseDeDatos: db.databaseName, fecha: new Date() });
  } catch (err) {
    res.status(500).json({ conexion: 'ERROR', detalle: err.message });
  }
});

// GET /api/test/colecciones -> lista las colecciones y cuántos documentos tiene cada una
router.get('/colecciones', async (req, res) => {
  try {
    const db = getDB();
    const cols = await db.listCollections().toArray();
    const datos = await Promise.all(
      cols.map(async (c) => ({ coleccion: c.name, documentos: await db.collection(c.name).countDocuments() }))
    );
    res.json(datos.sort((a, b) => a.coleccion.localeCompare(b.coleccion)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/test/usuarios -> usuarios sin el hash de la contraseña
router.get('/usuarios', async (req, res) => {
  try {
    const usuarios = await getDB()
      .collection('usuarios')
      .find({}, { projection: { contrasena_hash: 0 } })
      .sort({ nombre: 1 })
      .toArray();
    res.json({ total: usuarios.length, usuarios });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/test/publicaciones -> todas las publicaciones con datos del autor (si no es anónima)
router.get('/publicaciones', async (req, res) => {
  try {
    const pubs = await getDB()
      .collection('publicaciones')
      .aggregate([
        { $sort: { fecha_publicacion: -1 } },
        { $lookup: { from: 'usuarios', localField: 'usuario_id', foreignField: '_id', as: 'autor' } },
        { $set: { autor: { $arrayElemAt: ['$autor.nombre', 0] } } }
      ])
      .toArray();
    res.json({ total: pubs.length, publicaciones: pubs.map(ocultarAutorAnonimo) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/test/publicaciones/vigentes -> feed: solo publicaciones no expiradas
router.get('/publicaciones/vigentes', async (req, res) => {
  try {
    const ahora = new Date();
    const pubs = await getDB()
      .collection('publicaciones')
      .find({ $or: [{ fecha_expiracion: null }, { fecha_expiracion: { $gt: ahora } }] })
      .sort({ fecha_publicacion: -1 })
      .toArray();
    res.json({ consultadoEn: ahora, total: pubs.length, publicaciones: pubs.map(ocultarAutorAnonimo) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/test/resumen -> publicaciones por categoría y reacciones por tipo
router.get('/resumen', async (req, res) => {
  try {
    const db = getDB();
    const porCategoria = await db
      .collection('publicaciones')
      .aggregate([{ $group: { _id: '$categoria', total: { $sum: 1 } } }, { $sort: { total: -1 } }])
      .toArray();
    const porReaccion = await db
      .collection('reacciones')
      .aggregate([{ $group: { _id: '$tipo', total: { $sum: 1 } } }, { $sort: { total: -1 } }])
      .toArray();
    res.json({ publicacionesPorCategoria: porCategoria, reaccionesPorTipo: porReaccion });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
