const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'pasapalabra.db'));
// Modo DELETE (por defecto) en vez de WAL: así todos los datos viven en un único
// archivo pasapalabra.db, sin -wal/-shm aparte. Importante porque el proyecto
// vive dentro de OneDrive y necesitamos que un solo archivo contenga todo para
// que viaje y se sincronice correctamente entre equipos.
db.pragma('journal_mode = DELETE');

db.exec(`
CREATE TABLE IF NOT EXISTS sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  time_seconds INTEGER NOT NULL DEFAULT 180,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  set_id INTEGER NOT NULL REFERENCES sets(id) ON DELETE CASCADE,
  letter TEXT NOT NULL,
  prefix TEXT NOT NULL DEFAULT 'Empieza por',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  set_id INTEGER REFERENCES sets(id) ON DELETE SET NULL,
  set_name TEXT,
  player_name TEXT NOT NULL DEFAULT 'Jugador',
  correct INTEGER NOT NULL,
  wrong INTEGER NOT NULL,
  passed INTEGER NOT NULL,
  total INTEGER NOT NULL,
  duration_seconds INTEGER NOT NULL,
  finished_reason TEXT NOT NULL,
  played_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// Migraciones aditivas para partidas multijugador (modo, puntuación, agrupación de partida)
const gameColumns = db.prepare("PRAGMA table_info(games)").all().map((c) => c.name);
if (!gameColumns.includes('mode')) db.exec("ALTER TABLE games ADD COLUMN mode TEXT NOT NULL DEFAULT 'individual'");
if (!gameColumns.includes('score')) db.exec('ALTER TABLE games ADD COLUMN score INTEGER NOT NULL DEFAULT 0');
if (!gameColumns.includes('match_id')) db.exec('ALTER TABLE games ADD COLUMN match_id TEXT');
if (!gameColumns.includes('rank')) db.exec('ALTER TABLE games ADD COLUMN rank INTEGER');

const DEFAULT_LETTERS = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y','Z'];

const THEMED_SETS = [
  {
    name: 'Cultura general',
    time_seconds: 180,
    questions: {
      A: ['Empieza por', 'Mamífero rumiante de los Andes, primo de la llama, apreciado por su lana', 'Alpaca'],
      B: ['Empieza por', 'Color que resulta de mezclar el cielo y el mar', 'Azul'],
      C: ['Empieza por', 'Animal equino que se usa para montar y tirar de carros', 'Caballo'],
      D: ['Contiene la', 'Número entero que sigue al nueve', 'Diez'],
      E: ['Empieza por', 'Continente donde está España', 'Europa'],
      F: ['Empieza por', 'Vehículo que circula sobre raíles arrastrado por una locomotora', 'Ferrocarril'],
      G: ['Empieza por', 'Felino doméstico que maúlla', 'Gato'],
      H: ['Empieza por', 'Edificio donde se alojan los viajeros a cambio de un pago', 'Hotel'],
      I: ['Empieza por', 'País europeo con forma de bota', 'Italia'],
      J: ['Empieza por', 'Lugar al aire libre con columpios y toboganes para que jueguen los niños', 'Jardín'],
      K: ['Empieza por', 'Unidad de masa equivalente a mil gramos', 'Kilo'],
      L: ['Empieza por', 'Satélite natural de la Tierra, visible por la noche', 'Luna'],
      M: ['Empieza por', 'Gran masa de agua salada más pequeña que un océano', 'Mar'],
      N: ['Empieza por', 'Color que resulta de la ausencia total de luz', 'Negro'],
      Ñ: ['Contiene la', 'Mamífero andino parecido a una llama pequeña, apreciado por su fina lana', 'Vicuña'],
      O: ['Empieza por', 'Instrumento musical de viento con teclas, típico de iglesias', 'Órgano'],
      P: ['Empieza por', 'Ave marina que no vuela y vive en climas fríos como la Antártida', 'Pingüino'],
      Q: ['Empieza por', 'Producto lácteo sólido que se obtiene cuajando la leche', 'Queso'],
      R: ['Empieza por', 'Cada una de las barras de metal sobre las que circula un tren', 'Raíl'],
      S: ['Empieza por', 'Estrella alrededor de la cual orbita la Tierra', 'Sol'],
      T: ['Empieza por', 'Bebida caliente que se obtiene infusionando hojas de una planta', 'Té'],
      U: ['Empieza por', 'Conjunto de todo lo que existe: galaxias, planetas y estrellas', 'Universo'],
      V: ['Empieza por', 'Medio de transporte de dos ruedas que se mueve pedaleando', 'Bicicleta'],
      W: ['Empieza por', 'Tecnología que permite conectarse a internet sin cables dentro de una zona de cobertura', 'Wifi'],
      X: ['Contiene la', 'Tipo de rayos que permiten ver el interior del cuerpo en radiología', 'Rayos X'],
      Y: ['Empieza por', 'Hongo unicelular que se usa para fermentar el pan y la cerveza', 'Levadura'],
      Z: ['Empieza por', 'Animal salvaje africano parecido al caballo, con rayas blancas y negras', 'Cebra']
    }
  },
  {
    name: 'Animales',
    time_seconds: 180,
    questions: {
      A: ['Empieza por', 'Ave rapaz de gran tamaño, símbolo de fuerza y de vista muy aguda', 'Águila'],
      B: ['Empieza por', 'Mamífero marino de gran tamaño, el animal más grande del planeta', 'Ballena'],
      C: ['Empieza por', 'Reptil africano que cambia de color para camuflarse', 'Camaleón'],
      D: ['Empieza por', 'Mamífero marino muy inteligente que vive en grupos llamados manadas', 'Delfín'],
      E: ['Empieza por', 'Mamífero terrestre más grande del mundo, con grandes orejas y trompa', 'Elefante'],
      F: ['Empieza por', 'Ave de plumaje rosado que vive en lagunas y tiene las patas muy largas', 'Flamenco'],
      G: ['Empieza por', 'Primate de gran tamaño, el más grande de todos los simios', 'Gorila'],
      H: ['Empieza por', 'Mamífero africano semiacuático de gran tamaño y boca enorme', 'Hipopótamo'],
      I: ['Empieza por', 'Reptil de zonas tropicales, con cresta dorsal, que suele tomar el sol en los árboles', 'Iguana'],
      J: ['Empieza por', 'Mamífero africano con el cuello y las patas más largas de todos los animales', 'Jirafa'],
      K: ['Empieza por', 'Marsupial australiano de movimientos lentos que vive en los eucaliptos', 'Koala'],
      L: ['Empieza por', 'Felino conocido como "el rey de la selva"', 'León'],
      M: ['Empieza por', 'Único mamífero capaz de volar', 'Murciélago'],
      N: ['Empieza por', 'Mamífero semiacuático de río, de pelaje denso, que suele jugar con piedras', 'Nutria'],
      Ñ: ['Empieza por', 'Ave corredora sudamericana parecida al avestruz pero más pequeña', 'Ñandú'],
      O: ['Empieza por', 'Mamífero marino conocido como "ballena asesina", en realidad un delfín gigante', 'Orca'],
      P: ['Empieza por', 'Molusco marino de ocho tentáculos y gran inteligencia', 'Pulpo'],
      Q: ['Empieza por', 'Ave de vivos colores verde y rojo, considerada sagrada por los mayas', 'Quetzal'],
      R: ['Empieza por', 'Mamífero africano de gran tamaño con uno o dos cuernos en el hocico', 'Rinoceronte'],
      S: ['Empieza por', 'Reptil sin patas que se desplaza reptando por el suelo', 'Serpiente'],
      T: ['Empieza por', 'Felino de pelaje naranja con rayas negras, el felino más grande del mundo', 'Tigre'],
      U: ['Empieza por', 'Ave de plumaje blanco y negro, conocida por su inteligencia y por coleccionar objetos brillantes', 'Urraca'],
      V: ['Empieza por', 'Mamífero rumiante doméstico que da leche', 'Vaca'],
      W: ['Empieza por', 'Marsupial australiano de cuerpo robusto que vive en madrigueras', 'Wombat'],
      X: ['Contiene la', 'Raza de perro mexicano sin pelo, muy antigua', 'Xoloitzcuintle'],
      Y: ['Empieza por', 'Hembra del caballo', 'Yegua'],
      Z: ['Empieza por', 'Mamífero cánido de hocico puntiagudo y cola larga, conocido por su astucia', 'Zorro']
    }
  },
  {
    name: 'Geografía mundial',
    time_seconds: 240,
    questions: {
      A: ['Empieza por', 'País sudamericano cuya capital es Buenos Aires', 'Argentina'],
      B: ['Empieza por', 'País sudamericano cuyas capitales son La Paz y Sucre', 'Bolivia'],
      C: ['Empieza por', 'País sudamericano cuya capital es Bogotá', 'Colombia'],
      D: ['Empieza por', 'País del norte de Europa cuya capital es Copenhague', 'Dinamarca'],
      E: ['Empieza por', 'País sudamericano atravesado por la línea ecuatorial, cuya capital es Quito', 'Ecuador'],
      F: ['Empieza por', 'País europeo cuya capital es París', 'Francia'],
      G: ['Empieza por', 'País centroamericano cuya capital es Ciudad de Guatemala', 'Guatemala'],
      H: ['Empieza por', 'País centroamericano cuya capital es Tegucigalpa', 'Honduras'],
      I: ['Empieza por', 'País europeo con forma de bota, cuya capital es Roma', 'Italia'],
      J: ['Empieza por', 'País asiático formado por un archipiélago, cuya capital es Tokio', 'Japón'],
      K: ['Empieza por', 'País africano famoso por sus safaris, cuya capital es Nairobi', 'Kenia'],
      L: ['Empieza por', 'Pequeño país europeo situado entre Suiza y Austria', 'Liechtenstein'],
      M: ['Empieza por', 'País de Norteamérica cuya capital es Ciudad de México', 'México'],
      N: ['Empieza por', 'País escandinavo cuya capital es Oslo', 'Noruega'],
      Ñ: ['Contiene la', 'País europeo cuya capital es Madrid', 'España'],
      O: ['Empieza por', 'País de la península arábiga cuya capital es Mascate', 'Omán'],
      P: ['Empieza por', 'País sudamericano cuya capital es Lima', 'Perú'],
      Q: ['Contiene la', 'Capital de Ecuador, situada en los Andes', 'Quito'],
      R: ['Empieza por', 'País más extenso del mundo, cuya capital es Moscú', 'Rusia'],
      S: ['Empieza por', 'País escandinavo cuya capital es Estocolmo', 'Suecia'],
      T: ['Empieza por', 'País del norte de África cuya capital lleva el mismo nombre', 'Túnez'],
      U: ['Empieza por', 'Pequeño país sudamericano cuya capital es Montevideo', 'Uruguay'],
      V: ['Empieza por', 'País sudamericano petrolero cuya capital es Caracas', 'Venezuela'],
      W: ['Empieza por', 'Capital de Estados Unidos, ciudad donde está la Casa Blanca', 'Washington'],
      X: ['Contiene la', 'Estado del sur de México famoso por su gastronomía y el Día de los Muertos', 'Oaxaca'],
      Y: ['Empieza por', 'País de la península arábiga, uno de los más pobres de Asia', 'Yemen'],
      Z: ['Empieza por', 'País africano que limita con Sudáfrica, antes llamado Rodesia', 'Zimbabue']
    }
  },
  {
    name: 'Ciencia y naturaleza',
    time_seconds: 180,
    questions: {
      A: ['Empieza por', 'Capa de gases que rodea un planeta', 'Atmósfera'],
      B: ['Empieza por', 'Organismo unicelular sin núcleo definido, como el que se usa para producir el yogur', 'Bacteria'],
      C: ['Empieza por', 'Unidad estructural y funcional básica de todo ser vivo', 'Célula'],
      D: ['Empieza por', 'Mineral más duro que se conoce, formado por carbono puro', 'Diamante'],
      E: ['Empieza por', 'Conjunto de seres vivos y elementos no vivos que interactúan en un espacio determinado', 'Ecosistema'],
      F: ['Empieza por', 'Proceso por el cual las plantas transforman la luz solar en energía química', 'Fotosíntesis'],
      G: ['Empieza por', 'Fuerza de atracción que mantiene a los planetas en órbita y nos mantiene en el suelo', 'Gravedad'],
      H: ['Empieza por', 'Elemento químico más ligero y abundante del universo, de símbolo H', 'Hidrógeno'],
      I: ['Empieza por', 'Átomo o molécula con carga eléctrica, resultado de perder o ganar electrones', 'Ion'],
      J: ['Empieza por', 'Planeta más grande del sistema solar', 'Júpiter'],
      K: ['Empieza por', 'Unidad de temperatura del sistema internacional cuyo punto cero es el cero absoluto', 'Kelvin'],
      L: ['Empieza por', 'Energía electromagnética visible para el ojo humano', 'Luz'],
      M: ['Empieza por', 'Disciplina científica que estudia los números, las formas y las cantidades', 'Matemáticas'],
      N: ['Empieza por', 'Célula especializada en transmitir impulsos eléctricos en el sistema nervioso', 'Neurona'],
      Ñ: ['Contiene la', 'Estructura de hilos de seda que tejen las arañas para atrapar insectos', 'Telaraña'],
      O: ['Empieza por', 'Gas esencial para la respiración celular, de símbolo O', 'Oxígeno'],
      P: ['Empieza por', 'Astro que gira alrededor de una estrella, como la Tierra alrededor del Sol', 'Planeta'],
      Q: ['Empieza por', 'Partícula subatómica fundamental que forma los protones y neutrones', 'Quark'],
      R: ['Empieza por', 'Energía que se propaga en forma de ondas o partículas, como la del Sol o de un átomo', 'Radiación'],
      S: ['Empieza por', 'Estrella alrededor de la cual orbita la Tierra', 'Sol'],
      T: ['Empieza por', 'Instrumento que se usa para medir la temperatura', 'Termómetro'],
      U: ['Empieza por', 'Conjunto de todo lo que existe: galaxias, planetas, estrellas y materia', 'Universo'],
      V: ['Empieza por', 'Vaso sanguíneo que transporta la sangre de vuelta hacia el corazón', 'Vena'],
      W: ['Empieza por', 'Unidad de potencia eléctrica equivalente a un joule por segundo', 'Watt / Vatio'],
      X: ['Contiene la', 'Tipo de radiación electromagnética usada para ver el interior del cuerpo humano', 'Rayos X'],
      Y: ['Empieza por', 'Elemento químico esencial para la tiroides, presente en la sal yodada', 'Yodo'],
      Z: ['Empieza por', 'Disciplina biológica que estudia a los animales', 'Zoología']
    }
  }
];

function seedThemedSetsIfMissing() {
  const insertSet = db.prepare('INSERT INTO sets (name, time_seconds) VALUES (?, ?)');
  const insertQ = db.prepare(
    'INSERT INTO questions (set_id, letter, prefix, question, answer, position) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const findSet = db.prepare('SELECT id FROM sets WHERE name = ?');

  THEMED_SETS.forEach((set) => {
    if (findSet.get(set.name)) return;
    const { lastInsertRowid: setId } = insertSet.run(set.name, set.time_seconds);
    DEFAULT_LETTERS.forEach((letter, idx) => {
      const [prefix, question, answer] = set.questions[letter];
      insertQ.run(setId, letter, prefix, question, answer, idx);
    });
  });
}

seedThemedSetsIfMissing();

// Migración: los sets creados antes de añadir las letras K y W (u otras que falten)
// reciben esas filas ahora. Si el set coincide con uno de los temas predefinidos se
// usa la pregunta curada; si no, se inserta una fila vacía para que se complete a mano.
// También se recalcula "position" de todas las preguntas para mantener el orden alfabético.
function fillMissingLettersInExistingSets() {
  const insertQ = db.prepare(
    'INSERT INTO questions (set_id, letter, prefix, question, answer, position) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const updatePosition = db.prepare('UPDATE questions SET position = ? WHERE id = ?');
  const allSets = db.prepare('SELECT * FROM sets').all();

  allSets.forEach((set) => {
    const themed = THEMED_SETS.find((t) => t.name === set.name);
    const existing = db.prepare('SELECT * FROM questions WHERE set_id = ?').all(set.id);
    const existingLetters = new Set(existing.map((q) => q.letter));

    DEFAULT_LETTERS.forEach((letter) => {
      if (existingLetters.has(letter)) return;
      const curated = themed && themed.questions[letter];
      const [prefix, question, answer] = curated || ['Empieza por', '', ''];
      insertQ.run(set.id, letter, prefix, question, answer, DEFAULT_LETTERS.indexOf(letter));
    });

    const refreshed = db.prepare('SELECT * FROM questions WHERE set_id = ?').all(set.id);
    refreshed.forEach((q) => {
      const correctPosition = DEFAULT_LETTERS.indexOf(q.letter);
      if (correctPosition !== -1 && correctPosition !== q.position) {
        updatePosition.run(correctPosition, q.id);
      }
    });
  });
}

fillMissingLettersInExistingSets();

module.exports = { db, DEFAULT_LETTERS };
