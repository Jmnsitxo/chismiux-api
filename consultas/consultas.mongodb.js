// Consultas de prueba para mongosh o el shell de MongoDB Compass
// Uso: mongosh consultas/consultas.mongodb.js
db = db.getSiblingDB('chismiux');

print('\n1) Colecciones y número de documentos');
db.getCollectionNames().sort().forEach((c) => print(`   ${c}: ${db[c].countDocuments()}`));

print('\n2) Usuarios (sin contraseña)');
printjson(db.usuarios.find({}, { contrasena_hash: 0 }).sort({ nombre: 1 }).toArray());

print('\n3) Publicaciones vigentes (feed), más recientes primero');
printjson(
  db.publicaciones
    .find({ $or: [{ fecha_expiracion: null }, { fecha_expiracion: { $gt: new Date() } }] }, { contenido: 1, categoria: 1, anonima: 1, fecha_expiracion: 1 })
    .sort({ fecha_publicacion: -1 })
    .toArray()
);

print('\n4) Publicaciones anónimas próximas a vencer (menos de 24 h)');
printjson(
  db.publicaciones
    .find({ anonima: true, fecha_expiracion: { $gt: new Date(), $lt: new Date(Date.now() + 24 * 3600 * 1000) } }, { contenido: 1, fecha_expiracion: 1 })
    .toArray()
);

print('\n5) Publicaciones con identidad visible y su autor ($lookup)');
printjson(
  db.publicaciones
    .aggregate([
      { $match: { anonima: false } },
      { $lookup: { from: 'usuarios', localField: 'usuario_id', foreignField: '_id', as: 'autor' } },
      { $project: { _id: 0, contenido: 1, categoria: 1, autor: { $arrayElemAt: ['$autor.nombre', 0] } } }
    ])
    .toArray()
);

print('\n6) Publicaciones por categoría');
printjson(db.publicaciones.aggregate([{ $group: { _id: '$categoria', total: { $sum: 1 } } }, { $sort: { total: -1 } }]).toArray());

print('\n7) Respuestas a la pregunta del día');
const pregunta = db.preguntas.find().sort({ fecha: -1 }).limit(1).next();
print(`   Pregunta: ${pregunta.texto}`);
printjson(db.publicaciones.find({ pregunta_id: pregunta._id }, { _id: 0, contenido: 1, anonima: 1 }).toArray());

print('\n8) Reportes pendientes');
printjson(db.reportes.find({ estado: 'pendiente' }, { _id: 0, motivo: 1, estado: 1 }).toArray());

print('\n9) Índices de publicaciones (incluye el TTL)');
printjson(db.publicaciones.getIndexes().map((i) => ({ nombre: i.name, campos: i.key, ttl: i.expireAfterSeconds })));
