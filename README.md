# ChismiUX API

> Todos tenemos algo que contar.

Red social inspirada en los chismógrafos de los años 2000, para estudiantes de la Universidad de Xalapa.
Proyecto final de **Bases de Datos Avanzadas**. Parte 2: entorno de desarrollo y conexión entre **Node.js** y **MongoDB**.

## Integrantes

- José Martín Alvarez Monrea
- Samuel Habid Bruno Canales
- Miguel Ángel Jimenez Gomez

## Requisitos

- Node.js 18 o superior
- MongoDB Community Server (local, puerto 27017) o MongoDB Atlas
- MongoDB Compass o mongosh (para verificar)

## Instalación

```bash
git clone <url-del-repositorio>
cd chismiux-api
npm install
cp .env.example .env        # en Windows: copy .env.example .env
npm run seed                # crea la BD "chismiux", sus 7 colecciones e inserta datos de prueba
npm start                   # http://localhost:3000
```

## Estructura

```
chismiux-api/
├── src/
│   ├── config/db.js            # conexión a MongoDB (driver oficial)
│   ├── routes/test.routes.js   # rutas de prueba para consultar documentos
│   ├── scripts/seed.js         # colecciones, validación, índices y datos de prueba
│   ├── scripts/consultas.js    # consultas de prueba desde Node.js
│   └── server.js               # servidor Express
├── consultas/consultas.mongodb.js  # consultas para mongosh / Compass
├── .env.example
└── package.json
```

## Base de datos `chismiux`

| Colección | Campos principales |
|---|---|
| usuarios | nombre, correo (único), contrasena_hash, foto_perfil, carrera, semestre, rol, fecha_registro |
| publicaciones | usuario_id, pregunta_id, contenido, imagenes, categoria, anonima, fecha_publicacion, fecha_expiracion (TTL) |
| comentarios | usuario_id, publicacion_id, contenido, fecha |
| reacciones | usuario_id, publicacion_id (par único), tipo, fecha |
| seguimientos | seguidor_id, seguido_id (par único), fecha |
| preguntas | texto, fecha |
| reportes | usuario_id, publicacion_id, motivo, estado, fecha |

Cada colección tiene validación `$jsonSchema`. Las publicaciones anónimas tienen `fecha_expiracion` y un índice TTL las elimina al vencer; las de identidad visible guardan `null`.

Datos de prueba: 6 usuarios (5 estudiantes y 1 administrador) y 6 publicaciones, más comentarios, reacciones, seguimientos, preguntas y un reporte. Contraseña de prueba de todos los usuarios: `Chismi123` (se guarda con hash bcrypt).

## Rutas de prueba

| Método | Ruta | Qué devuelve |
|---|---|---|
| GET | `/api/test/ping` | Estado de la conexión con MongoDB |
| GET | `/api/test/colecciones` | Colecciones y número de documentos |
| GET | `/api/test/usuarios` | Usuarios (sin contraseña) |
| GET | `/api/test/publicaciones` | Publicaciones con autor (oculto si es anónima) |
| GET | `/api/test/publicaciones/vigentes` | Feed: solo publicaciones no expiradas |
| GET | `/api/test/resumen` | Publicaciones por categoría y reacciones por tipo |

## Verificación de consultas

Desde Node.js (incluye pruebas de validación e índice único):

```bash
npm run consultas
```

Desde mongosh (o el shell integrado de MongoDB Compass):

```bash
mongosh consultas/consultas.mongodb.js
```
