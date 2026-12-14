// Crea la base de datos "chismiux", sus 7 colecciones con validación e índices,
// e inserta datos de prueba (5+ usuarios y 5+ publicaciones).
// Uso: npm run seed
const bcrypt = require('bcryptjs');
const { ObjectId } = require('mongodb');
const { connectDB, closeDB } = require('../config/db');

const HORA = 60 * 60 * 1000;
const ahora = new Date();
const haceHoras = (h) => new Date(ahora.getTime() - h * HORA);
const enHoras = (h) => new Date(ahora.getTime() + h * HORA);

// ---------- Validación de esquema por colección ----------
const oid = { bsonType: 'objectId' };
const fecha = { bsonType: 'date' };
const texto = (max) => ({ bsonType: 'string', minLength: 1, maxLength: max });

const esquemas = {
  usuarios: {
    required: ['nombre', 'correo', 'contrasena_hash', 'carrera', 'semestre', 'rol', 'fecha_registro'],
    properties: {
      nombre: texto(80),
      correo: { bsonType: 'string', pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
      contrasena_hash: texto(200),
      foto_perfil: { bsonType: ['string', 'null'] },
      carrera: texto(80),
      semestre: { bsonType: 'int', minimum: 1, maximum: 12 },
      rol: { enum: ['usuario', 'administrador'] },
      fecha_registro: fecha
    }
  },
  publicaciones: {
    required: ['usuario_id', 'contenido', 'categoria', 'anonima', 'fecha_publicacion'],
    properties: {
      usuario_id: oid,
      pregunta_id: { bsonType: ['objectId', 'null'] },
      contenido: texto(1000),
      imagenes: { bsonType: 'array', items: { bsonType: 'string' } },
      categoria: { enum: ['anecdota', 'confesion', 'experiencia', 'meme', 'momento', 'pregunta'] },
      anonima: { bsonType: 'bool' },
      fecha_publicacion: fecha,
      fecha_expiracion: { bsonType: ['date', 'null'] }
    }
  },
  comentarios: {
    required: ['usuario_id', 'publicacion_id', 'contenido', 'fecha'],
    properties: { usuario_id: oid, publicacion_id: oid, contenido: texto(500), fecha }
  },
  reacciones: {
    required: ['usuario_id', 'publicacion_id', 'tipo', 'fecha'],
    properties: { usuario_id: oid, publicacion_id: oid, tipo: { enum: ['me_gusta', 'risa', 'sorpresa', 'triste', 'enojo'] }, fecha }
  },
  seguimientos: {
    required: ['seguidor_id', 'seguido_id', 'fecha'],
    properties: { seguidor_id: oid, seguido_id: oid, fecha }
  },
  preguntas: {
    required: ['texto', 'fecha'],
    properties: { texto: texto(200), fecha }
  },
  reportes: {
    required: ['usuario_id', 'publicacion_id', 'motivo', 'estado', 'fecha'],
    properties: { usuario_id: oid, publicacion_id: oid, motivo: texto(300), estado: { enum: ['pendiente', 'revisado', 'descartado'] }, fecha }
  }
};

const indices = {
  usuarios: [[{ correo: 1 }, { unique: true }]],
  publicaciones: [
    [{ fecha_publicacion: -1 }],
    // TTL: MongoDB borra la publicación anónima cuando llega su fecha_expiracion
    [{ fecha_expiracion: 1 }, { expireAfterSeconds: 0 }],
    [{ usuario_id: 1 }]
  ],
  comentarios: [[{ publicacion_id: 1 }]],
  reacciones: [[{ usuario_id: 1, publicacion_id: 1 }, { unique: true }]],
  seguimientos: [[{ seguidor_id: 1, seguido_id: 1 }, { unique: true }]],
  preguntas: [[{ fecha: -1 }]],
  reportes: [[{ publicacion_id: 1 }], [{ estado: 1 }]]
};

async function main() {
  const db = await connectDB();

  // 1. Crear (o recrear) las colecciones con su validador
  const existentes = (await db.listCollections().toArray()).map((c) => c.name);
  for (const [nombre, esquema] of Object.entries(esquemas)) {
    if (existentes.includes(nombre)) await db.collection(nombre).drop();
    await db.createCollection(nombre, {
      validator: { $jsonSchema: { bsonType: 'object', ...esquema } },
      validationLevel: 'strict',
      validationAction: 'error'
    });
    for (const [campos, opciones] of indices[nombre]) {
      await db.collection(nombre).createIndex(campos, opciones || {});
    }
    console.log(`  • colección "${nombre}" creada`);
  }

  // 2. Usuarios (contraseña de prueba para todos: Chismi123)
  const hash = await bcrypt.hash('Chismi123', 10);
  const u = Array.from({ length: 6 }, () => new ObjectId());
  const usuarios = [
    { _id: u[0], nombre: 'Alex Rivera', correo: 'alumno1@example.com', carrera: 'Ingeniería en IA', semestre: 5, rol: 'usuario' },
    { _id: u[1], nombre: 'Sam López', correo: 'alumno2@example.com', carrera: 'Ingeniería en IA', semestre: 5, rol: 'usuario' },
    { _id: u[2], nombre: 'Dani Morales', correo: 'alumno3@example.com', carrera: 'Psicología', semestre: 3, rol: 'usuario' },
    { _id: u[3], nombre: 'Fer Castillo', correo: 'alumno4@example.com', carrera: 'Derecho', semestre: 7, rol: 'usuario' },
    { _id: u[4], nombre: 'Majo Hernández', correo: 'alumno5@example.com', carrera: 'Diseño Gráfico', semestre: 1, rol: 'usuario' },
    { _id: u[5], nombre: 'Admin ChismiUX', correo: 'admin@example.com', carrera: 'Administración', semestre: 9, rol: 'administrador' }
  ].map((x, i) => ({ ...x, contrasena_hash: hash, foto_perfil: null, fecha_registro: haceHoras(240 - i * 24) }));
  await db.collection('usuarios').insertMany(usuarios);

  // 3. Pregunta del día (la publica el administrador)
  const q = [new ObjectId(), new ObjectId()];
  await db.collection('preguntas').insertMany([
    { _id: q[0], texto: '¿Cuál ha sido tu peor cita?', fecha: haceHoras(6) },
    { _id: q[1], texto: '¿Qué es lo más raro que has visto en la universidad?', fecha: haceHoras(30) }
  ]);

  // 4. Publicaciones: anónimas (temporales) y con identidad visible (sin expiración)
  const p = Array.from({ length: 6 }, () => new ObjectId());
  await db.collection('publicaciones').insertMany([
    { _id: p[0], usuario_id: u[0], pregunta_id: q[0], contenido: 'Llegué al café equivocado y tardé media hora en notarlo.', imagenes: [], categoria: 'anecdota', anonima: true, fecha_publicacion: haceHoras(2), fecha_expiracion: enHoras(22) },
    { _id: p[1], usuario_id: u[1], pregunta_id: null, contenido: 'Un día increíble con mis amigos.', imagenes: ['uploads/momento_amigos.jpg'], categoria: 'momento', anonima: false, fecha_publicacion: haceHoras(5), fecha_expiracion: null },
    { _id: p[2], usuario_id: u[2], pregunta_id: null, contenido: 'Confieso que nunca he entendido cómo funciona la biblioteca.', imagenes: [], categoria: 'confesion', anonima: true, fecha_publicacion: haceHoras(10), fecha_expiracion: enHoras(2) },
    { _id: p[3], usuario_id: u[3], pregunta_id: null, contenido: '¿Alguien sabe si abren la cafetería el sábado?', imagenes: [], categoria: 'pregunta', anonima: false, fecha_publicacion: haceHoras(20), fecha_expiracion: null },
    { _id: p[4], usuario_id: u[4], pregunta_id: q[1], contenido: 'Vi a un perro asistir a toda la clase de cálculo. Sacó mejor cara que yo.', imagenes: ['uploads/perro_calculo.jpg'], categoria: 'meme', anonima: true, fecha_publicacion: haceHoras(26), fecha_expiracion: enHoras(46) },
    { _id: p[5], usuario_id: u[0], pregunta_id: null, contenido: 'Mi primer semestre fue un caos, pero conocí a gente increíble.', imagenes: [], categoria: 'experiencia', anonima: false, fecha_publicacion: haceHoras(48), fecha_expiracion: null }
  ]);

  // 5. Comentarios, reacciones, seguimientos y reportes
  await db.collection('comentarios').insertMany([
    { usuario_id: u[1], publicacion_id: p[0], contenido: 'Jajaja a mí me pasó lo mismo.', fecha: haceHoras(1) },
    { usuario_id: u[2], publicacion_id: p[1], contenido: '¡Qué buena foto!', fecha: haceHoras(4) },
    { usuario_id: u[4], publicacion_id: p[3], contenido: 'Sí, de 9 a 2.', fecha: haceHoras(18) },
    { usuario_id: u[3], publicacion_id: p[4], contenido: 'El perro merece su título.', fecha: haceHoras(20) }
  ]);
  await db.collection('reacciones').insertMany([
    { usuario_id: u[1], publicacion_id: p[0], tipo: 'risa', fecha: haceHoras(1) },
    { usuario_id: u[2], publicacion_id: p[0], tipo: 'risa', fecha: haceHoras(1) },
    { usuario_id: u[3], publicacion_id: p[1], tipo: 'me_gusta', fecha: haceHoras(3) },
    { usuario_id: u[0], publicacion_id: p[4], tipo: 'sorpresa', fecha: haceHoras(22) },
    { usuario_id: u[2], publicacion_id: p[4], tipo: 'risa', fecha: haceHoras(21) },
    { usuario_id: u[4], publicacion_id: p[5], tipo: 'me_gusta', fecha: haceHoras(40) }
  ]);
  await db.collection('seguimientos').insertMany([
    { seguidor_id: u[0], seguido_id: u[1], fecha: haceHoras(100) },
    { seguidor_id: u[1], seguido_id: u[0], fecha: haceHoras(99) },
    { seguidor_id: u[2], seguido_id: u[0], fecha: haceHoras(80) },
    { seguidor_id: u[4], seguido_id: u[3], fecha: haceHoras(50) }
  ]);
  await db.collection('reportes').insertMany([
    { usuario_id: u[3], publicacion_id: p[2], motivo: 'Podría identificar a una persona.', estado: 'pendiente', fecha: haceHoras(8) }
  ]);

  console.log('\nDocumentos insertados:');
  for (const nombre of Object.keys(esquemas)) {
    console.log(`  ${nombre.padEnd(14)} ${await db.collection(nombre).countDocuments()}`);
  }
}

main()
  .then(() => console.log('\n✔ Base de datos "chismiux" lista.'))
  .catch((err) => {
    console.error('✖ Error al sembrar datos:', err.message);
    process.exitCode = 1;
  })
  .finally(closeDB);
