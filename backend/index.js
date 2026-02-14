const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = 3000;
const ML_SERVICE_URL = 'http://127.0.0.1:8000';

app.use(cors());
app.use(express.json());

const DB_PATH = path.join(__dirname, 'shelter.db');
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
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

        // Fast Coordinate Generation (No DB calls inside loop)
        const hasValidPoint = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) > 0.000001 && Math.abs(lng) > 0.000001;

        const locations = locationsRaw.map(loc => {
            const locationText = loc.Intake_Found_Location || '';
            const hash = locationText.split("").reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
            const cityCenter = {
                'Austin': { lat: 30.2672, lng: -97.7431 },
                'Long Beach': { lat: 33.7701, lng: -118.1937 },
                'San Jose': { lat: 37.3382, lng: -121.8863 },
            }[loc.City] || { lat: 30.2672, lng: -97.7431 };
            
            // Radial Distribution
            const seed = (Math.abs(hash) % 10000) / 10000;
            const angle = seed * Math.PI * 2;
            const u = (Math.abs(hash * 13) % 10000) / 10000;
            const dist = Math.sqrt(u) * 0.15; 

            const directLat = Number(loc.direct_lat);
            const directLng = Number(loc.direct_lng);
            const geoLat = Number(loc.geo_lat);
            const geoLng = Number(loc.geo_lng);

            // Priority: direct source coordinates > geocoded cache > pseudo city-offset fallback.
            const chosenLat = hasValidPoint(directLat, directLng) ? directLat : (hasValidPoint(geoLat, geoLng) ? geoLat : (cityCenter.lat + dist * Math.cos(angle)));
            const chosenLng = hasValidPoint(directLat, directLng) ? directLng : (hasValidPoint(geoLat, geoLng) ? geoLng : (cityCenter.lng + dist * Math.sin(angle)));

            return {
                ...loc,
                lat: chosenLat,
                lng: chosenLng,
                top_breeds: [] // Disabled for performance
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

// 3. Proxy to ML Service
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

app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
});
