// Consultas de prueba desde Node.js (mismas que consultas/consultas.mongodb.js)
// Uso: npm run consultas
const { connectDB, closeDB } = require('../config/db');

const titulo = (t) => console.log(`\n=== ${t} ===`);

async function main() {
  const db = await connectDB();
  const ahora = new Date();

  titulo('1) Colecciones y número de documentos');
  for (const c of (await db.listCollections().toArray()).map((x) => x.name).sort()) {
    console.log(`   ${c.padEnd(14)} ${await db.collection(c).countDocuments()}`);
  }

  titulo('2) Usuarios (sin contraseña)');
  console.table(
    await db.collection('usuarios').find({}, { projection: { _id: 0, nombre: 1, correo: 1, carrera: 1, semestre: 1, rol: 1 } }).sort({ nombre: 1 }).toArray()
  );

  titulo('3) Publicaciones vigentes (feed)');
  console.table(
    (
      await db
        .collection('publicaciones')
        .find({ $or: [{ fecha_expiracion: null }, { fecha_expiracion: { $gt: ahora } }] })
        .sort({ fecha_publicacion: -1 })
        .toArray()
    ).map((p) => ({ contenido: p.contenido.slice(0, 45), categoria: p.categoria, anonima: p.anonima, expira: p.fecha_expiracion ? p.fecha_expiracion.toISOString() : 'nunca' }))
  );

  titulo('4) Publicaciones con identidad visible y su autor ($lookup)');
  console.table(
    await db
      .collection('publicaciones')
      .aggregate([
        { $match: { anonima: false } },
        { $lookup: { from: 'usuarios', localField: 'usuario_id', foreignField: '_id', as: 'autor' } },
        { $project: { _id: 0, autor: { $arrayElemAt: ['$autor.nombre', 0] }, categoria: 1, contenido: 1 } }
      ])
      .toArray()
  );

  titulo('5) Publicaciones por categoría');
  console.table(await db.collection('publicaciones').aggregate([{ $group: { _id: '$categoria', total: { $sum: 1 } } }, { $sort: { total: -1 } }]).toArray());

  titulo('6) Reacciones por publicación (top)');
  console.table(
    await db
      .collection('reacciones')
      .aggregate([
        { $group: { _id: '$publicacion_id', reacciones: { $sum: 1 } } },
        { $lookup: { from: 'publicaciones', localField: '_id', foreignField: '_id', as: 'p' } },
        { $project: { _id: 0, publicacion: { $substrCP: [{ $arrayElemAt: ['$p.contenido', 0] }, 0, 40] }, reacciones: 1 } },
        { $sort: { reacciones: -1 } }
      ])
      .toArray()
  );

  titulo('7) Prueba de validación: insertar un usuario sin correo debe fallar');
  try {
    await db.collection('usuarios').insertOne({ nombre: 'Sin correo' });
    console.log('   (se insertó: la validación no está activa)');
  } catch (e) {
    console.log(`   Rechazado por MongoDB: ${e.message}`);
  }

  titulo('8) Prueba de índice único: correo repetido debe fallar');
  try {
    const u = await db.collection('usuarios').findOne({});
    const { _id, ...copia } = u;
    await db.collection('usuarios').insertOne(copia);
    console.log('   (se insertó: el índice único no está activo)');
  } catch (e) {
    console.log(`   Rechazado por MongoDB: ${e.message.split(' dup key')[0]}`);
  }
}

main()
  .catch((err) => {
    console.error('✖ Error:', err.message);
    process.exitCode = 1;
  })
  .finally(closeDB);
