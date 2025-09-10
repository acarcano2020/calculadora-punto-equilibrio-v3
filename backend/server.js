// --- Módulo 1: Importaciones y Configuración Inicial ---
// Usamos 'Express' para crear el servidor, 'cors' para la seguridad entre dominios,
// y 'dotenv' para manejar variables de entorno secretas.
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch'; // Usamos node-fetch para compatibilidad

// Carga las variables de entorno (como la API Key) desde un archivo .env
dotenv.config();

// Inicializa la aplicación de Express
const app = express();
// Define el puerto. Vercel lo asignará automáticamente, pero usamos 3001 para pruebas locales.
const PORT = process.env.PORT || 3001;

// --- Módulo 2: Middlewares (Capas de Procesamiento) ---

// Configuración de CORS: Es una medida de seguridad crucial.
// Solo permitimos que tu sitio web en Hostinger ('aulassinmuros.com')
// y el entorno de desarrollo local puedan comunicarse con este servidor.
const whitelist = ['https://aulassinmuros.com', 'http://localhost:3000', 'http://127.0.0.1:5500'];
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || whitelist.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Acceso no permitido por CORS'));
    }
  },
};
app.use(cors(corsOptions));

// Permite que el servidor entienda las solicitudes que vienen en formato JSON.
app.use(express.json());


// --- Módulo 3: Definición de la Ruta de la API ---

// Creamos el endpoint '/api/generar-analisis' que recibirá las solicitudes del front-end.
// Usamos el método POST porque el front-end enviará datos (el prompt) en el cuerpo de la solicitud.
app.post('/api/generar-analisis', async (req, res) => {
  console.log("Solicitud recibida en /api/generar-analisis");

  // Extraemos el 'prompt' que nos envió la calculadora
  const { prompt } = req.body;

  // Obtenemos la API Key de Google de las variables de entorno.
  // Es SECRETA y NUNCA está expuesta en el código.
  const apiKey = process.env.GOOGLE_API_KEY;

  // --- Validación de Seguridad ---
  if (!apiKey) {
    console.error("Error: GOOGLE_API_KEY no está configurada en el servidor.");
    // Enviamos una respuesta de error clara si la clave no está configurada.
    return res.status(500).json({ error: 'Error de configuración del servidor: API Key no encontrada.' });
  }

  if (!prompt) {
    return res.status(400).json({ error: 'No se proporcionó un prompt en la solicitud.' });
  }

  // --- Módulo 4: Llamada a la API Externa (Google) ---
  const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

  try {
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1 }
    };

    // Este es el momento clave: NUESTRO SERVIDOR (no el navegador del usuario)
    // hace la llamada a la API de Google.
    const googleResponse = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!googleResponse.ok) {
        const errorBody = await googleResponse.text();
        console.error("Error en la respuesta de la API de Google:", googleResponse.status, errorBody);
        throw new Error(`Error en la API de Google: ${googleResponse.statusText}`);
    }

    const result = await googleResponse.json();
    const generatedText = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (generatedText) {
      // Si todo sale bien, enviamos el texto generado de vuelta al front-end.
      res.json({ generatedText });
    } else {
      throw new Error("Respuesta de la IA inválida o vacía.");
    }

  } catch (error) {
    console.error("Error al procesar la solicitud a la IA:", error.message);
    res.status(500).json({ error: `Hubo un error al comunicarse con el servicio de IA. ${error.message}` });
  }
});


// --- Módulo 5: Iniciar el Servidor ---

// El servidor se pone en marcha y empieza a "escuchar" peticiones en el puerto definido.
app.listen(PORT, () => {
  console.log(`Servidor intermediario escuchando en el puerto ${PORT}`);
});
