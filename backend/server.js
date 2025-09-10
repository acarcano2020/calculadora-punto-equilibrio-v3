// --- Módulo 1: Importaciones y Configuraciones ---
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import rateLimit from 'express-rate-limit'; // <-- NUEVO: Importamos el limitador de peticiones

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// --- Módulo 2: Middlewares (Capas de Seguridad y Procesamiento) ---

// Configuración de CORS (Cross-Origin Resource Sharing)
const whitelist = ['https://aulassinmuros.com', 'http://localhost:3000', 'http://127.0.0.1:5500'];
const corsOptions = {
    origin: function (origin, callback) {
        if (whitelist.indexOf(origin) !== -1 || !origin) {
            callback(null, true);
        } else {
            callback(new Error('No permitido por CORS'));
        }
    }
};
app.use(cors(corsOptions));
app.use(express.json());

// <-- NUEVO: Implementación del Rate Limiter -->
// Este middleware actuará como un "guardia de tráfico".
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // Ventana de tiempo: 15 minutos
    max: 20, // Límite: cada IP puede hacer 20 peticiones cada 15 minutos
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas solicitudes desde esta IP, por favor intente de nuevo después de 15 minutos.' },
});

// Aplicamos el rate limiter a nuestra ruta de la API
app.use('/api/generar-analisis', limiter);


// --- Módulo 3: La Ruta Principal de la API ---
app.post('/api/generar-analisis', async (req, res) => {
    const { prompt } = req.body;

    // <-- NUEVO: Validación y Sanitización del Prompt -->
    // "Inspeccionamos el equipaje" antes de procesar la solicitud.
    if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
        return res.status(400).json({ error: 'El prompt es inválido o está vacío.' });
    }
    if (prompt.length > 2000) { // Límite de longitud para evitar prompts abusivos
        return res.status(400).json({ error: 'El prompt es demasiado largo.' });
    }
    // Una sanitización muy básica para evitar scripts simples.
    const sanitizedPrompt = prompt.replace(/<script.*?>.*?<\/script>/gi, '');


    // Lógica para llamar a la API de Google
    try {
        const apiKey = process.env.GOOGLE_API_KEY;
        if (!apiKey) {
            console.error("Error: La variable de entorno GOOGLE_API_KEY no está configurada.");
            return res.status(500).json({ error: 'Error de configuración del servidor.' });
        }

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
        const payload = {
            contents: [{ parts: [{ text: sanitizedPrompt }] }], // Usamos el prompt sanitizado
            generationConfig: { temperature: 0.2 }
        };

        const apiResponse = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!apiResponse.ok) {
            const errorText = await apiResponse.text();
            console.error("Error desde la API de Google:", errorText);
            throw new Error(`Error en la API externa: ${apiResponse.statusText}`);
        }

        const result = await apiResponse.json();
        const generatedText = result.candidates?.[0]?.content?.parts?.[0]?.text;

        if (generatedText) {
            res.status(200).json({ generatedText });
        } else {
            throw new Error("Respuesta de la IA inválida o vacía.");
        }

    } catch (error) {
        console.error("Error en el servidor al procesar la solicitud:", error);
        res.status(500).json({ error: 'Hubo un error interno al procesar tu solicitud.' });
    }
});

// --- Módulo 4: Iniciar el Servidor ---
app.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`);
});


