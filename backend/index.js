require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = 3000;
const ML_SERVICE_URL = 'http://127.0.0.1:8000';

// Google Maps API Key - set via environment variable or replace with your key
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY || '';
const LLM_API_BASE_URL = process.env.LLM_API_BASE_URL || 'https://api.openai.com/v1';
const LLM_MODEL = process.env.LLM_MODEL || 'gpt-5.1';
const LLM_API_KEY = process.env.LLM_API_KEY || '';

app.use(cors());
app.use(express.json());

const DB_PATH = path.join(__dirname, 'shelter.db');
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        // Migration: add album_file column if it doesn't exist
        db.run('ALTER TABLE animals ADD COLUMN album_file TEXT', (alterErr) => {
            if (alterErr && !alterErr.message.includes('duplicate column')) {
                console.error('Migration error:', alterErr.message);
            } else {
                console.log('album_file column ready.');
            }
        });
    }
});

// Helper to query DB
const queryDB = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

const getAustinWeather = async () => {
    const url = 'https://api.open-meteo.com/v1/forecast';
    const response = await axios.get(url, {
        params: {
            latitude: 30.2672,
            longitude: -97.7431,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,is_day',
            timezone: 'America/Chicago'
        }
    });

    const current = response.data?.current;
    if (!current) {
        throw new Error('No weather data returned');
    }

    return {
        temperature_c: current.temperature_2m,
        apparent_temperature_c: current.apparent_temperature,
        humidity_percent: current.relative_humidity_2m,
        weather_code: current.weather_code,
        is_day: current.is_day
    };
};

const parseJsonFromLLM = (rawText) => {
    if (!rawText || typeof rawText !== 'string') return null;

    try {
        return JSON.parse(rawText);
    } catch (_) {
        const start = rawText.indexOf('{');
        const end = rawText.lastIndexOf('}');
        if (start === -1 || end === -1 || end <= start) return null;

        try {
            return JSON.parse(rawText.slice(start, end + 1));
        } catch (_) {
            return null;
        }
    }
};

const splitSentences = (text = '') => String(text)
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);

const clampText = (text, maxSentences = 2, maxChars = 260) => {
    if (!text) return '';
    const compact = String(text).replace(/\s+/g, ' ').trim();
    const sentences = splitSentences(compact).slice(0, maxSentences).join(' ');
    const chosen = sentences || compact;
    return chosen.length > maxChars ? `${chosen.slice(0, maxChars - 1).trim()}...` : chosen;
};

const normalizeAdvice = (advice = {}) => {
    const supplies = Array.isArray(advice.supplies) ? advice.supplies : [];
    const beginnerTips = Array.isArray(advice.beginner_tips) ? advice.beginner_tips : [];

    return {
        legal_notice: clampText(advice.legal_notice, 3, 320),
        weather_advice: clampText(advice.weather_advice, 3, 320),
        supplies: supplies.slice(0, 4).map((item) => clampText(item, 1, 90)).filter(Boolean),
        beginner_tips: beginnerTips.slice(0, 3).map((item) => clampText(item, 2, 200)).filter(Boolean),
        disclaimer: clampText(advice.disclaimer, 2, 220)
    };
};

const buildPetContext = (bodyPet, dbPet, animalId) => ({
    id: animalId || bodyPet?.id || dbPet?.Animal_ID || null,
    name: bodyPet?.name || dbPet?.Intake_Name || 'Unknown',
    type: bodyPet?.type || dbPet?.Intake_Animal_Type || 'Unknown',
    breed: bodyPet?.breed || dbPet?.Intake_Breed || 'Unknown',
    age: bodyPet?.age || dbPet?.Intake_Age_upon_Intake || 'Unknown',
    color: bodyPet?.color || dbPet?.Intake_Color || 'Unknown',
    intake_condition: bodyPet?.intake_condition || dbPet?.Intake_Intake_Condition || 'Unknown'
});

// Helper to build WHERE clause from filters
const buildFilters = (query) => {
    let sql = ' WHERE 1=1';
    let params = [];

    if (query.city && query.city !== 'All') {
        sql += ' AND City = ?';
        params.push(query.city);
    }

    if (query.type && query.type !== 'All') {
        sql += ' AND Intake_Animal_Type = ?';
        params.push(query.type);
    }

    if (query.sex && query.sex !== 'All') {
        sql += ' AND Intake_Sex_upon_Intake LIKE ?';
        params.push(`%${query.sex}%`); // Matches "Intact Male", "Neutered Male" etc.
    }

    if (query.condition && query.condition !== 'All') {
        sql += ' AND Intake_Intake_Condition = ?';
        params.push(query.condition);
    }

    // Age Filter (Simple heuristics based on string)
    if (query.age && query.age !== 'All') {
        if (query.age === 'Baby') {
            sql += ' AND (Intake_Age_upon_Intake LIKE "%month%" OR Intake_Age_upon_Intake LIKE "%week%" OR Intake_Age_upon_Intake LIKE "%day%")';
        } else if (query.age === 'Adult') {
            sql += ' AND (Intake_Age_upon_Intake LIKE "%year%" AND Intake_Age_upon_Intake NOT LIKE "10 year%" AND Intake_Age_upon_Intake NOT LIKE "11 year%" AND Intake_Age_upon_Intake NOT LIKE "12 year%" AND Intake_Age_upon_Intake NOT LIKE "13 year%" AND Intake_Age_upon_Intake NOT LIKE "14 year%" AND Intake_Age_upon_Intake NOT LIKE "15 year%")';
        } else if (query.age === 'Senior') {
            sql += ' AND (Intake_Age_upon_Intake LIKE "1_ year%" OR Intake_Age_upon_Intake LIKE "2_ year%")'; // 10+ years
        }
    }

    return { sql, params };
};

// 1. Get Animals (Gallery / Stream)
app.get('/api/animals', async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        const offset = (page - 1) * limit;

        const { sql: whereClause, params: whereParams } = buildFilters(req.query);

        const sql = `SELECT * FROM animals ${whereClause} LIMIT ? OFFSET ?`;
        const params = [...whereParams, limit, offset];

        const rows = await queryDB(sql, params);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Global Stats (Dashboard Map) - Optimized
app.get('/api/stats/global', async (req, res) => {
    try {
        const { sql: whereClause, params } = buildFilters(req.query);

        // Run independent queries in parallel
        const [outcomes, intakes, locationsRaw, trendsRaw, intakeTypes] = await Promise.all([
            // 1. Outcome Distribution
            queryDB(`
                SELECT Target_Outcome, COUNT(*) as count 
                FROM animals 
                ${whereClause}
                GROUP BY Target_Outcome
            `, params),

            // 2. Intake by Type (Species)
            queryDB(`
                SELECT Intake_Animal_Type, COUNT(*) as count 
                FROM animals 
                ${whereClause}
                GROUP BY Intake_Animal_Type
            `, params),

            // 3. Outcomes by Location (Top 200)
            queryDB(`
                SELECT 
                    a.Intake_Found_Location, 
                    a.City, 
                    COUNT(*) as count,
                    AVG(CASE WHEN a.Intake_Lat IS NOT NULL AND TRIM(a.Intake_Lat) != '' THEN CAST(a.Intake_Lat AS REAL) END) as direct_lat,
                    AVG(CASE WHEN a.Intake_Lng IS NOT NULL AND TRIM(a.Intake_Lng) != '' THEN CAST(a.Intake_Lng AS REAL) END) as direct_lng,
                    MAX(gc.lat) as geo_lat,
                    MAX(gc.lng) as geo_lng
                FROM animals a
                LEFT JOIN geo_cache gc ON gc.address = a.Intake_Found_Location
                ${whereClause} AND a.Target_Outcome = 'Adoption'
                GROUP BY a.Intake_Found_Location, a.City
                ORDER BY count DESC
                LIMIT 200
            `, params),

            // 4. Time Series Trend (Adoptions per Month)
            queryDB(`
                SELECT 
                    CASE
                        WHEN Outcome_DateTime LIKE '__/__/%' THEN substr(Outcome_DateTime, 7, 4) || '-' || substr(Outcome_DateTime, 1, 2)
                        WHEN Outcome_DateTime LIKE '____-__-%' THEN substr(Outcome_DateTime, 1, 4) || '-' || substr(Outcome_DateTime, 6, 2)
                        ELSE 'Unknown'
                    END as month_year,
                    COUNT(*) as count
                FROM animals
                ${whereClause} AND Target_Outcome = 'Adoption'
                GROUP BY month_year
                HAVING month_year != 'Unknown'
                ORDER BY month_year DESC
                LIMIT 24
            `, params),

            // 5. Intake Source (Stray, Surrender, etc.)
            queryDB(`
                SELECT Intake_Intake_Type, COUNT(*) as count
                FROM animals
                ${whereClause}
                GROUP BY Intake_Intake_Type
            `, params)
        ]);

        const hasValidPoint = (lat, lng) => Number.isFinite(lat) && Math.abs(lat) > 0.000001 && Math.abs(lng) > 0.000001;

        const cityCenters = {
            'Austin': { lat: 30.2672, lng: -97.7431, radius: 0.09 }, // ~10km
            'Long Beach': { lat: 33.7701, lng: -118.1937, radius: 0.07 }, // ~8km
            'San Jose': { lat: 37.3382, lng: -121.8863, radius: 0.09 }, // ~10km
        };

        function randomPointInCity(city) {
            const center = cityCenters[city] || cityCenters['Austin'];
            const r = center.radius * Math.sqrt(Math.random()); 
            const theta = Math.random() * 2 * Math.PI;

            const dLat = r * Math.cos(theta);
            const dLng = r * Math.sin(theta) / Math.cos(center.lat * Math.PI / 180);
            return {
                lat: center.lat + dLat,
                lng: center.lng + dLng
            };
        }

        const locations = locationsRaw.map(loc => {
            const directLat = Number(loc.direct_lat);
            const directLng = Number(loc.direct_lng);
            const geoLat = Number(loc.geo_lat);
            const geoLng = Number(loc.geo_lng);
            let chosenLat, chosenLng;
            if (hasValidPoint(directLat, directLng)) {
                chosenLat = directLat;
                chosenLng = directLng;
            } else if (hasValidPoint(geoLat, geoLng)) {
                chosenLat = geoLat;
                chosenLng = geoLng;
            } else {
                const city = loc.City || 'Austin';
                const pt = randomPointInCity(city);
                chosenLat = pt.lat;
                chosenLng = pt.lng;
            }
            return {
                ...loc,
                lat: chosenLat,
                lng: chosenLng,
                top_breeds: [] 
            };
        });

        // Reverse trends to show oldest -> newest
        const trends = trendsRaw.reverse();

        res.json({
            outcomes,
            intakes,
            locations,
            trends,
            intake_types: intakeTypes
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. Google Maps API Key endpoint
app.get('/api/config/maps', (req, res) => {
    res.json({ apiKey: GOOGLE_MAPS_API_KEY });
});

// 4. Geocode locations using Google Maps Geocoding API (batch with caching)
app.post('/api/geocode', async (req, res) => {
    try {
        const { addresses, city } = req.body; // Array of address strings + optional city
        if (!addresses || !Array.isArray(addresses)) {
            return res.status(400).json({ error: 'addresses array required' });
        }

        const results = {};
        const toGeocode = [];

        // Check cache first
        for (const addr of addresses) {
            const cached = await queryDB(
                'SELECT lat, lng FROM geo_cache WHERE address = ? AND lat != 0 AND lng != 0',
                [addr]
            );
            if (cached.length > 0) {
                results[addr] = { lat: cached[0].lat, lng: cached[0].lng };
            } else {
                toGeocode.push(addr);
            }
        }

        // Geocode uncached addresses using Google Maps API
        if (GOOGLE_MAPS_API_KEY && toGeocode.length > 0) {
            const citySuffix = city || 'Austin, TX';
            for (const addr of toGeocode.slice(0, 50)) { // Limit to 50 per request
                try {
                    const cleanAddr = addr.replace(/ in .+\(TX\)$/, '') + ', ' + citySuffix;
                    const response = await axios.get(
                        'https://maps.googleapis.com/maps/api/geocode/json',
                        {
                            params: {
                                address: cleanAddr,
                                key: GOOGLE_MAPS_API_KEY
                            },
                            timeout: 5000
                        }
                    );
                    
                    if (response.data.status === 'OK' && response.data.results.length > 0) {
                        const loc = response.data.results[0].geometry.location;
                        results[addr] = { lat: loc.lat, lng: loc.lng };
                        
                        // Cache the result
                        db.run(
                            'INSERT OR REPLACE INTO geo_cache (address, lat, lng, score) VALUES (?, ?, ?, ?)',
                            [addr, loc.lat, loc.lng, 100]
                        );
                    }
                } catch (e) {
                    console.error(`Geocode error for ${addr}: ${e.message}`);
                }
            }
        }

        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 5. Proxy to ML Service
app.post('/api/predict', async (req, res) => {
    try {
        const response = await axios.post(`${ML_SERVICE_URL}/predict`, req.body);
        res.json(response.data);
    } catch (err) {
        console.error("ML Prediction Error:", err.message);
        res.status(500).json({ error: 'ML Service unavailable' });
    }
});

app.post('/api/recommend', async (req, res) => {
    try {
        const response = await axios.post(`${ML_SERVICE_URL}/recommend`, req.body);
        res.json(response.data);
    } catch (err) {
        console.error("ML Recommendation Error:", err.message);
        res.status(500).json({ error: 'ML Service unavailable' });
    }
});

app.post('/api/adoption-advice', async (req, res) => {
    try {
        if (!LLM_API_KEY) {
            return res.status(400).json({
                error: 'LLM API key is missing. Set LLM_API_KEY in your backend environment.'
            });
        }

        const animalId = req.body?.animal_id;
        const inputPet = req.body?.pet || {};
        const adopterProfile = req.body?.adopter_profile || {};
        const location = req.body?.location || 'Austin, Texas';

        let dbPet = null;
        if (animalId) {
            const rows = await queryDB(`
                SELECT
                    Animal_ID,
                    Intake_Name,
                    Intake_Animal_Type,
                    Intake_Breed,
                    Intake_Age_upon_Intake,
                    Intake_Color,
                    Intake_Intake_Condition
                FROM animals
                WHERE Animal_ID = ?
                LIMIT 1
            `, [animalId]);
            dbPet = rows[0] || null;
        }

        const pet = buildPetContext(inputPet, dbPet, animalId);

        let weather = null;
        try {
            weather = await getAustinWeather();
        } catch (weatherErr) {
            console.error('Weather API error:', weatherErr.message);
        }

        const systemPrompt = [
            'You are an assistant for first-time pet adopters in Austin, Texas.',
            'Adopt a warm, calm, supportive tone similar to a caring clinic nurse.',
            'Sound empathetic and encouraging, so adopters feel confident and prepared.',
            'Use practical language, never guilt-trip, shame, or exaggerate.',
            'Provide cautious, practical guidance.',
            'Do not give legal advice and do not invent legal code citations.',
            'If law details are uncertain, say users should verify with local authorities.',
            'Keep every section concise and readable.',
            'legal_notice and weather_advice must each be 2-3 short sentences.',
            'supplies must be 3-4 short bullet items.',
            'beginner_tips must be exactly 3 items, each 1-2 short sentences.',
            'disclaimer must be 1 short sentence.',
            'When possible, mention the pet name naturally for a personal touch.',
            'Output ONLY valid JSON with this schema:',
            '{',
            '"legal_notice": "string",',
            '"weather_advice": "string",',
            '"supplies": ["string", "string"],',
            '"beginner_tips": ["string", "string", "string"],',
            '"disclaimer": "string"',
            '}'
        ].join(' ');

        const userPrompt = JSON.stringify({
            task: 'Generate adoption guidance for this specific pet and adopter context.',
            style_goal: 'Warm, reassuring, people-centered guidance that encourages responsible adoption readiness.',
            location,
            known_context: {
                legal_hint: 'Animal abandonment is illegal; remind user to verify Austin/Texas official sources.',
                weather
            },
            pet,
            adopter_profile: adopterProfile
        });

        const response = await axios.post(
            `${LLM_API_BASE_URL}/chat/completions`,
            {
                model: LLM_MODEL,
                temperature: 0.2,
                max_completion_tokens: 450,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ]
            },
            {
                headers: {
                    Authorization: `Bearer ${LLM_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const messageContent = response.data?.choices?.[0]?.message?.content;
        const rawContent = typeof messageContent === 'string'
            ? messageContent
            : Array.isArray(messageContent)
                ? messageContent.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('')
                : '';
        const parsed = parseJsonFromLLM(rawContent);

        if (!parsed) {
            return res.status(502).json({
                error: 'LLM response was not valid JSON',
                raw_response: rawContent
            });
        }

        const conciseAdvice = normalizeAdvice(parsed);

        res.json({
            pet,
            location,
            weather,
            advice: conciseAdvice,
            model: LLM_MODEL
        });
    } catch (err) {
        const llmError = err.response?.data || err.message;
        console.error('LLM Advice Error:', llmError);
        res.status(500).json({ error: 'Failed to generate adoption advice', detail: llmError });
    }
});

app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
});
