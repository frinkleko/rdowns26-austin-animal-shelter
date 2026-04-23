import { useEffect, useState } from 'react';
import axios from 'axios';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, CartesianGrid, RadialBarChart, RadialBar } from 'recharts';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { Filter, LayoutGrid, Map as MapIcon, List, Info, Search, ShieldCheck, Heart, Clock, ChevronDown, MapPin, TrendingUp, AlertCircle, ArrowLeft, Sparkles } from 'lucide-react';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

const SPECIES_COLORS: Record<string, { fill: string; border: string; label: string }> = {
    Dog: { fill: '#3B82F6', border: '#2563EB', label: 'Dogs' },
    Cat: { fill: '#FBBF24', border: '#F59E0B', label: 'Cats' },
    Bird: { fill: '#34D399', border: '#10B981', label: 'Birds' },
    Other: { fill: '#A78BFA', border: '#8B5CF6', label: 'Other' },
};
const DEFAULT_MAP_COLOR = { fill: '#3B82F6', border: '#2563EB' };

interface LocationData {
    Intake_Found_Location: string;
    count: number;
    lat?: number;
    lng?: number;
    top_breeds: string[];
}

interface MarkerGroup {
    type: string;
    locations: LocationData[];
    fillColor: string;
    borderColor: string;
}

function ClusteredMarkers({ groups }: { groups: MarkerGroup[] }) {
    const map = useMap();

    useEffect(() => {
        const isSingleColor = groups.length <= 1;

        const clusterGroup = (L as any).markerClusterGroup({
            maxClusterRadius: 120,
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            zoomToBoundsOnClick: true,
            animateAddingMarkers: true,
            iconCreateFunction: (cluster: any) => {
                const markers = cluster.getAllChildMarkers();
                const childCount = markers.reduce(
                    (sum: number, m: any) => sum + (m.options.locationCount || 1), 0
                );

                let cFill: string, cBorder: string;
                if (isSingleColor) {
                    cFill = groups[0]?.fillColor || DEFAULT_MAP_COLOR.fill;
                    cBorder = groups[0]?.borderColor || DEFAULT_MAP_COLOR.border;
                } else {
                    const typeCounts: Record<string, number> = {};
                    markers.forEach((m: any) => {
                        const t = m.options.speciesType || 'all';
                        typeCounts[t] = (typeCounts[t] || 0) + (m.options.locationCount || 1);
                    });
                    const dominant = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
                    const dominantColor = SPECIES_COLORS[dominant] || DEFAULT_MAP_COLOR;
                    cFill = dominantColor.fill;
                    cBorder = dominantColor.border;
                }

                const size = Math.max(32, Math.min(Math.sqrt(childCount) * 6, 65));
                return L.divIcon({
                    html: `<div style="
                        width:${size}px;height:${size}px;border-radius:50%;
                        background:${cFill};opacity:0.65;
                        border:2.5px solid ${cBorder};
                        display:flex;align-items:center;justify-content:center;
                        color:#fff;font-weight:800;font-size:${size > 50 ? 14 : 11}px;
                        box-shadow:0 2px 8px rgba(0,0,0,0.15);
                    ">${childCount}</div>`,
                    className: '',
                    iconSize: L.point(size, size),
                    iconAnchor: L.point(size / 2, size / 2),
                });
            },
        });

        groups.forEach(({ type, locations, fillColor, borderColor }) => {
            locations.filter(l => l.lat != null && l.lng != null).forEach(loc => {
                const markerSize = 14;
                const marker = L.marker([loc.lat!, loc.lng!], {
                    icon: L.divIcon({
                        html: `<div style="
                            width:${markerSize}px;height:${markerSize}px;border-radius:50%;
                            background:${fillColor};opacity:0.8;
                            border:2px solid ${borderColor};
                            box-shadow:0 1px 4px rgba(0,0,0,0.12);
                        "></div>`,
                        className: '',
                        iconSize: L.point(markerSize, markerSize),
                        iconAnchor: L.point(markerSize / 2, markerSize / 2),
                    }),
                    locationCount: loc.count,
                    speciesType: type,
                } as any);

                const topBreed = loc.top_breeds?.[0];
                const tagColor = SPECIES_COLORS[type] || DEFAULT_MAP_COLOR;
                marker.bindPopup(`
                    <div style="padding:12px;min-width:220px;font-family:system-ui,sans-serif">
                        <p style="font-size:10px;font-weight:900;color:${tagColor.border};text-transform:uppercase;letter-spacing:-0.03em;margin:0 0 4px">
                            ${type === 'all' ? 'Location Hotspot' : type + ' Hotspot'}
                        </p>
                        <h3 style="font-weight:700;color:#1e293b;font-size:14px;border-bottom:1px solid #f1f5f9;padding-bottom:8px;margin:0 0 12px">${loc.Intake_Found_Location}</h3>
                        <div style="background:#eff6ff;padding:10px;border-radius:8px;border:1px solid #dbeafe;margin-bottom:12px">
                            <p style="font-size:9px;font-weight:900;color:#60a5fa;text-transform:uppercase;margin:0 0 6px">GPS Coordinates</p>
                            <div style="font-size:12px;font-family:monospace;color:#475569">
                                Lat: <strong style="color:#1e293b">${loc.lat!.toFixed(4)}</strong><br/>
                                Lng: <strong style="color:#1e293b">${loc.lng!.toFixed(4)}</strong>
                            </div>
                        </div>
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
                            <span style="font-size:12px;color:#94a3b8;font-style:italic">Total Adoptions</span>
                            <span style="font-weight:900;color:${tagColor.border};font-size:20px;letter-spacing:-0.05em">${loc.count}</span>
                        </div>
                        ${topBreed ? `
                        <div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #f1f5f9">
                            <p style="font-size:9px;font-weight:900;color:#94a3b8;text-transform:uppercase;margin:0 0 8px">Dominant Breed</p>
                            <div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#334155">
                                <div style="width:6px;height:6px;border-radius:50%;background:${tagColor.fill}"></div>
                                ${topBreed}
                            </div>
                        </div>` : ''}
                    </div>
                `);

                clusterGroup.addLayer(marker);
            });
        });

        map.addLayer(clusterGroup);

        return () => {
            map.removeLayer(clusterGroup);
        };
    }, [map, groups]);

    return null;
}

interface Stats {
    outcomes: { Target_Outcome: string; count: number }[];
    intakes: { Intake_Animal_Type: string; count: number }[];
    locations: {
        Intake_Found_Location: string;
        count: number;
        lat?: number;
        lng?: number;
        top_breeds: string[];
    }[];
    trends: { month_year: string; count: number }[];
    intake_types: { Intake_Intake_Type: string; count: number }[];
}

interface Animal {
    Animal_ID: string;
    Intake_Name: string;
    Intake_Animal_Type: string;
    Intake_Breed: string;
    Intake_Color: string;
    Intake_Age_upon_Intake: string;
    Intake_Sex_upon_Intake: string;
    Intake_Intake_Condition: string;
    Intake_Found_Location: string;
    Target_Outcome: string;
    album_file?: string;
}

interface AdoptionAdvice {
    legal_notice?: string;
    weather_advice?: string;
    supplies?: string[];
    beginner_tips?: string[];
    disclaimer?: string;
}

interface AdviceResponse {
    advice: AdoptionAdvice;
    weather?: {
        temperature_c?: number;
        apparent_temperature_c?: number;
        humidity_percent?: number;
    } | null;
    model?: string;
}

export default function Dashboard({ externalFilters }: { externalFilters?: any }) {
    const [view, setView] = useState<'map' | 'gallery' | 'stream'>('map');
    const [stats, setStats] = useState<Stats | null>(null);
    const [mapLocationsByType, setMapLocationsByType] = useState<Record<string, LocationData[]>>({});
    const [animals, setAnimals] = useState<Animal[]>([]);
    const [adviceByAnimal, setAdviceByAnimal] = useState<Record<string, AdviceResponse>>({});
    const [tipsPage, setTipsPage] = useState<{ animal: Animal; response: AdviceResponse } | null>(null);
    const [loadingAdviceId, setLoadingAdviceId] = useState<string | null>(null);
    const [speciesFilter, setSpeciesFilter] = useState<string[]>([]);
    const [filters, setFilters] = useState({
        age: 'All',
        sex: 'All',
        condition: 'All'
    });
    const [showFilters, setShowFilters] = useState(false);
    const [city, setCity] = useState("Austin");
    const cityCenters: Record<string, [number, number]> = {
        "Austin": [30.2672, -97.7431],
        "Long Beach": [33.7701, -118.1937],
        "San Jose": [37.3382, -121.8863],
    };
    const [googleMapsApiKey, setGoogleMapsApiKey] = useState<string>('');

    // Fetch Google Maps API key from backend
    useEffect(() => {
        fetch('http://localhost:3000/api/config/maps')
            .then(res => res.json())
            .then(data => setGoogleMapsApiKey(data.apiKey || ''))
            .catch(() => {});
    }, []);

    // React to external filter requests (e.g. from AI Tools)
    useEffect(() => {
        if (externalFilters) {
            const { type, ...rest } = externalFilters;
            if (type && type !== 'All') {
                setSpeciesFilter([type]);
            }
            setFilters(prev => ({ ...prev, ...rest }));
            setView('gallery');
        }
    }, [externalFilters]);

    const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setCity(e.target.value);
    };

    useEffect(() => {
        const baseParams: Record<string, string> = { city };
        if (filters.age !== 'All') baseParams.age = filters.age;
        if (filters.sex !== 'All') baseParams.sex = filters.sex;
        if (filters.condition !== 'All') baseParams.condition = filters.condition;
        if (city === 'All') delete baseParams.city;

        if (view === 'map') {
            if (speciesFilter.length === 0) {
                axios.get('http://localhost:3000/api/stats/global', { params: baseParams })
                    .then(res => {
                        setStats(res.data);
                        setMapLocationsByType({ all: res.data.locations || [] });
                    })
                    .catch(console.error);
            } else {
                const calls = speciesFilter.map(type =>
                    axios.get('http://localhost:3000/api/stats/global', { params: { ...baseParams, type } })
                );
                Promise.all([
                    axios.get('http://localhost:3000/api/stats/global', { params: baseParams }),
                    ...calls,
                ]).then(([statsRes, ...typeResults]) => {
                    setStats(statsRes.data);
                    const locsByType: Record<string, LocationData[]> = {};
                    speciesFilter.forEach((type, i) => {
                        locsByType[type] = typeResults[i].data.locations || [];
                    });
                    setMapLocationsByType(locsByType);
                }).catch(console.error);
            }
        } else {
            if (speciesFilter.length === 0) {
                axios.get('http://localhost:3000/api/animals', { params: { ...baseParams, limit: 60 } })
                    .then(res => setAnimals(res.data))
                    .catch(console.error);
            } else if (speciesFilter.length === 1) {
                axios.get('http://localhost:3000/api/animals', { params: { ...baseParams, type: speciesFilter[0], limit: 60 } })
                    .then(res => setAnimals(res.data))
                    .catch(console.error);
            } else {
                Promise.all(speciesFilter.map(type =>
                    axios.get('http://localhost:3000/api/animals', { params: { ...baseParams, type, limit: 60 } })
                )).then(results => {
                    setAnimals(results.flatMap(r => r.data));
                }).catch(console.error);
            }
        }
    }, [filters, speciesFilter, view, city]);

    const handleFilterChange = (key: string, value: string) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const getAnimalKey = (animal: Animal, index: number) => animal.Animal_ID || `${animal.Intake_Name || 'animal'}-${index}`;

    const handleGenerateAdvice = async (animal: Animal, index: number) => {
        const key = getAnimalKey(animal, index);

        if (adviceByAnimal[key]) {
            setTipsPage({ animal, response: adviceByAnimal[key] });
            return;
        }

        setLoadingAdviceId(key);

        try {
            const res = await axios.post('http://localhost:3000/api/adoption-advice', {
                animal_id: animal.Animal_ID,
                pet: {
                    id: animal.Animal_ID,
                    name: animal.Intake_Name,
                    type: animal.Intake_Animal_Type,
                    breed: animal.Intake_Breed,
                    age: animal.Intake_Age_upon_Intake,
                    color: animal.Intake_Color,
                    intake_condition: animal.Intake_Intake_Condition
                },
                location: `${city}, Texas`,
                adopter_profile: {
                    first_time_owner: true
                }
            });

            const payload: AdviceResponse = {
                advice: res.data.advice || {},
                weather: res.data.weather || null,
                model: res.data.model
            };
            setAdviceByAnimal(prev => ({ ...prev, [key]: payload }));
            setTipsPage({ animal, response: payload });
        } catch (err: any) {
            console.error(err);
            const message = err?.response?.data?.error || 'Failed to generate adoption tips';
            alert(message);
        }

        setLoadingAdviceId(null);
    };

    // Helper to get totals for the overview bar
    const totalAdoptions = stats?.outcomes.find(o => o.Target_Outcome === 'Adoption')?.count || 0;
    const totalAnimals = stats?.intakes.reduce((acc, curr) => acc + curr.count, 0) || 0;

    if (tipsPage) {
        const { animal, response } = tipsPage;
        const advice = response.advice || {};
        const weather = response.weather;

        return (
            <div className="h-full overflow-auto bg-[radial-gradient(1200px_600px_at_10%_0%,#dbeafe_0%,rgba(219,234,254,0)_60%),radial-gradient(1000px_500px_at_100%_0%,#fce7f3_0%,rgba(252,231,243,0)_60%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_55%,#eef2ff_100%)]">
                <div className="max-w-5xl mx-auto px-4 md:px-8 py-6 md:py-10">
                    <div className="bg-white/65 backdrop-blur-2xl border border-white/80 rounded-3xl shadow-[0_18px_60px_rgba(15,23,42,0.16)] p-4 md:p-6 mb-6">
                        <div className="flex items-start md:items-center justify-between gap-4">
                            <button
                                onClick={() => setTipsPage(null)}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 text-white text-sm font-bold hover:bg-slate-700 transition"
                            >
                                <ArrowLeft size={16} />
                                Back to Results
                            </button>
                            <div className="text-right">
                                <p className="text-xs uppercase tracking-[0.2em] text-slate-500 font-bold">Personal Adoption Guide</p>
                                <p className="text-xs text-slate-500">{response.model ? `Powered by ${response.model}` : 'LLM Assisted'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white/60 backdrop-blur-2xl border border-white/80 rounded-[2rem] shadow-[0_20px_70px_rgba(15,23,42,0.18)] p-6 md:p-8">
                        <div className="grid md:grid-cols-[1fr_auto] gap-6 items-start">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-600 mb-2">For Your Selected Pet</p>
                                <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">{animal.Intake_Name || 'New Arrival'}</h2>
                                <p className="text-lg text-slate-600 mt-2 font-semibold">{animal.Intake_Breed}</p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">{animal.Intake_Sex_upon_Intake}</span>
                                    <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">{animal.Intake_Age_upon_Intake}</span>
                                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">{city}, Texas</span>
                                </div>
                            </div>
                            <div className="w-28 h-28 md:w-36 md:h-36 rounded-3xl bg-white/70 border border-white/80 grid place-items-center text-6xl shadow-inner overflow-hidden">
                                {animal.album_file ? (
                                    <img
                                        src={animal.album_file}
                                        alt={animal.Intake_Name || 'Pet'}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            const emoji =
                                                animal.Intake_Animal_Type === 'Dog'
                                                    ? '🐶'
                                                    : animal.Intake_Animal_Type === 'Cat'
                                                    ? '🐱'
                                                    : '🐾';
                                            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="100%" height="100%" fill="white"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="120">${emoji}</text></svg>`;
                                            e.currentTarget.src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
                                        }}
                                    />
                                ) : (
                                    animal.Intake_Animal_Type === 'Dog' ? '🐶' : animal.Intake_Animal_Type === 'Cat' ? '🐱' : '🐾'
                                )}
                            </div>
                        </div>

                        {weather && (
                            <div className="mt-6 p-4 rounded-2xl bg-gradient-to-r from-cyan-100/70 to-blue-100/70 border border-white/70">
                                <p className="text-xs font-black uppercase tracking-[0.16em] text-cyan-800 mb-1">Current Local Weather</p>
                                <p className="text-sm font-semibold text-slate-700">
                                    {Math.round(weather.temperature_c || 0)}°C feel like {Math.round(weather.apparent_temperature_c || 0)}°C, humidity {weather.humidity_percent || '--'}%.
                                </p>
                            </div>
                        )}

                        <div className="mt-8 grid md:grid-cols-2 gap-4">
                            <section className="rounded-2xl bg-white/75 border border-white/90 shadow-sm p-4">
                                <p className="font-black text-slate-900 flex items-center gap-2"><ShieldCheck size={16} className="text-blue-600" />Legal Reminder</p>
                                <p className="text-slate-700 mt-2 text-sm leading-relaxed">{advice.legal_notice}</p>
                            </section>

                            <section className="rounded-2xl bg-white/75 border border-white/90 shadow-sm p-4">
                                <p className="font-black text-slate-900 flex items-center gap-2"><MapPin size={16} className="text-amber-600" />Weather Care</p>
                                <p className="text-slate-700 mt-2 text-sm leading-relaxed">{advice.weather_advice}</p>
                            </section>

                            <section className="rounded-2xl bg-white/75 border border-white/90 shadow-sm p-4">
                                <p className="font-black text-slate-900 flex items-center gap-2"><Sparkles size={16} className="text-emerald-600" />Starter Supplies</p>
                                <ul className="mt-2 space-y-2 text-sm text-slate-700">
                                    {(advice.supplies || []).map((item, idx) => (
                                        <li key={idx} className="flex gap-2"><span className="text-emerald-600">•</span><span>{item}</span></li>
                                    ))}
                                </ul>
                            </section>

                            <section className="rounded-2xl bg-white/75 border border-white/90 shadow-sm p-4">
                                <p className="font-black text-slate-900 flex items-center gap-2"><Heart size={16} className="text-pink-600 fill-pink-600" />First-Time Owner Tips</p>
                                <ul className="mt-2 space-y-2 text-sm text-slate-700">
                                    {(advice.beginner_tips || []).map((item, idx) => (
                                        <li key={idx} className="flex gap-2"><span className="text-pink-600">•</span><span>{item}</span></li>
                                    ))}
                                </ul>
                            </section>
                        </div>

                        {advice.disclaimer && (
                            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                                <p className="text-xs font-medium text-slate-500">{advice.disclaimer}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[#f8fafc] relative overflow-hidden">

            {/* 1. TOP NAVIGATION & OVERVIEW */}
            <div className="bg-white border-b border-slate-200 px-8 py-4 z-30 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Pets Go Home</h1>
                            <div className="relative group">
                                <select
                                    value={city}
                                    onChange={handleCityChange}
                                    className="appearance-none bg-blue-50 border border-blue-100 text-blue-700 font-bold py-1 pl-3 pr-8 rounded-lg cursor-pointer focus:ring-2 focus:ring-blue-500 focus:border-blue-500 hover:bg-blue-100 transition-colors"
                                >
                                    <option value="Austin">Austin</option>
                                    <option value="Long Beach">Long Beach</option>
                                    <option value="San Jose">San Jose</option>
                                </select>
                                <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 text-blue-500 pointer-events-none" size={16} />
                            </div>
                        </div>
                        <p className="text-slate-500 text-xs font-medium uppercase tracking-widest">Real-time Adoption Intelligence</p>
                    </div>

                    <div className="flex items-center space-x-4">
                        <div className="flex bg-slate-100 p-1 rounded-xl">
                            {[
                                { id: 'map', icon: MapIcon, label: 'Map Explorer' },
                                { id: 'gallery', icon: LayoutGrid, label: 'Gallery' },
                                { id: 'stream', icon: List, label: 'Data Stream' }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setView(tab.id as any)}
                                    className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${view === tab.id ? 'bg-white text-blue-600 shadow-md ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                >
                                    <tab.icon size={16} />
                                    <span className="hidden sm:inline">{tab.label}</span>
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={() => setShowFilters(!showFilters)}
                            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-bold border-2 transition-all ${showFilters ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200' : 'bg-white border-slate-200 text-slate-700 hover:border-blue-400 hover:text-blue-600'
                                }`}
                        >
                            <Filter size={16} />
                            <span>Filters</span>
                        </button>
                    </div>
                </div>

                {/* QUICK STATS BAR */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                    <div className="bg-blue-50 border border-blue-100 p-3 rounded-xl">
                        <p className="text-blue-600 text-[10px] font-black uppercase mb-1">Total Impact</p>
                        <p className="text-2xl font-bold text-blue-900">{totalAnimals.toLocaleString()}</p>
                        <p className="text-blue-700/60 text-[10px]">Animals Tracked</p>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-xl">
                        <p className="text-emerald-600 text-[10px] font-black uppercase mb-1">Adoption Success</p>
                        <p className="text-2xl font-bold text-emerald-900">{totalAdoptions.toLocaleString()}</p>
                        <p className="text-emerald-700/60 text-[10px]">Family Matches</p>
                    </div>
                    <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl">
                        <p className="text-amber-600 text-[10px] font-black uppercase mb-1">Rescue Rate</p>
                        <p className="text-2xl font-bold text-amber-900">{totalAnimals ? ((totalAdoptions / totalAnimals) * 100).toFixed(1) : 0}%</p>
                        <p className="text-amber-700/60 text-[10px]">Overall Efficiency</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <p className="text-slate-600 text-[10px] font-black uppercase mb-1">Active Filters</p>
                        <p className="text-lg font-bold text-slate-900 truncate">
                            {speciesFilter.length === 0 ? 'All' : speciesFilter.join(', ')} • {filters.age}
                        </p>
                        <p className="text-slate-700/60 text-[10px]">Scope of Analysis</p>
                    </div>
                </div>
            </div>

            {/* 2. FILTER PANEL (Collapsible) */}
            {showFilters && (
                <div className="bg-white border-b border-slate-200 p-6 animate-in slide-in-from-top duration-300 z-20">
                    <div className="max-w-7xl mx-auto space-y-6">
                        {/* Species — multi-select */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest w-24 shrink-0">Species</label>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    onClick={() => setSpeciesFilter([])}
                                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 border ${speciesFilter.length === 0
                                        ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-200'
                                        : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                                    }`}
                                >All</button>
                                {['Dog', 'Cat', 'Bird', 'Other'].map(species => {
                                    const isActive = speciesFilter.includes(species);
                                    const color = SPECIES_COLORS[species];
                                    return (
                                        <button
                                            key={species}
                                            onClick={() => setSpeciesFilter(prev =>
                                                prev.includes(species) ? prev.filter(s => s !== species) : [...prev, species]
                                            )}
                                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 border ${isActive
                                                ? 'text-white shadow-md'
                                                : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                                            }`}
                                            style={isActive ? { background: color.border, borderColor: color.border } : {}}
                                        >{species}</button>
                                    );
                                })}
                            </div>
                        </div>
                        {/* Other filters — single-select */}
                        {[
                            { label: 'Age Group', key: 'age', options: ['All', 'Baby', 'Adult', 'Senior'] },
                            { label: 'Sex', key: 'sex', options: ['All', 'Male', 'Female'] },
                            { label: 'Condition', key: 'condition', options: ['All', 'Normal', 'Injured', 'Sick', 'Nursing', 'Aged'] }
                        ].map(f => (
                            <div key={f.key} className="flex flex-col sm:flex-row sm:items-center gap-3">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest w-24 shrink-0">{f.label}</label>
                                <div className="flex flex-wrap gap-2">
                                    {f.options.map(o => {
                                        const isActive = (filters as any)[f.key] === o;
                                        return (
                                            <button
                                                key={o}
                                                onClick={() => handleFilterChange(f.key, o)}
                                                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 border ${isActive
                                                        ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-200'
                                                        : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                                                    }`}
                                            >
                                                {o}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 3. MAIN CONTENT AREA */}
            <div className="flex-1 overflow-auto p-8">

                {/* VIEW: MAP */}
                {view === 'map' && stats && (
                    <div className="space-y-8 animate-in fade-in zoom-in-95 duration-500 pb-10">
                        <div className="h-[65vh] min-h-[500px] rounded-3xl overflow-hidden shadow-2xl shadow-blue-100/50 border-4 border-white relative z-0">
                            <MapContainer center={cityCenters[city] || cityCenters["Austin"]} zoom={11} style={{ height: '100%', width: '100%' }} key={city}>
                                {googleMapsApiKey ? (
                                    <TileLayer
                                        url={`https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&key=${googleMapsApiKey}`}
                                        attribution='&copy; Google Maps'
                                        maxZoom={20}
                                    />
                                ) : (
                                    <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" attribution='&copy; CARTO' />
                                )}
                                <ClusteredMarkers groups={Object.entries(mapLocationsByType).map(([type, locs]) => {
                                    const color = type === 'all' ? DEFAULT_MAP_COLOR : (SPECIES_COLORS[type] || DEFAULT_MAP_COLOR);
                                    return { type, locations: locs, fillColor: color.fill, borderColor: color.border };
                                })} />
                            </MapContainer>

                            {/* FLOATING LEGEND */}
                            <div className="absolute bottom-6 left-6 bg-white/90 backdrop-blur-md p-4 rounded-2xl shadow-xl z-[1000] border border-slate-100 max-w-xs">
                                <h4 className="text-xs font-black text-slate-800 uppercase mb-3 flex items-center gap-2">
                                    <Info size={14} className="text-blue-500" />
                                    {city} Insights
                                </h4>
                                <div className="space-y-2 text-[11px] text-slate-600 font-medium">
                                    <p>• Bubbles scale by adoption density.</p>
                                    {speciesFilter.length === 0 ? (
                                        <p>• <span className="text-blue-600 font-bold">Blue</span> represents all species.</p>
                                    ) : (
                                        speciesFilter.map(type => {
                                            const c = SPECIES_COLORS[type];
                                            return c ? (
                                                <p key={type}>• <span style={{ color: c.border }} className="font-bold">{c.label}</span> shown in <span style={{ color: c.border }} className="font-bold">{type === 'Cat' ? 'Orange' : type === 'Dog' ? 'Blue' : type === 'Bird' ? 'Green' : 'Purple'}</span>.</p>
                                            ) : null;
                                        })
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* ROW 1: Distribution Charts */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto">
                            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 h-[450px]">
                                <div className="flex items-center justify-between mb-8">
                                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                        <ShieldCheck size={18} className="text-blue-500" />
                                        Outcome Distribution
                                    </h3>
                                </div>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={stats.outcomes} cx="50%" cy="45%" innerRadius={70} outerRadius={95} paddingAngle={8} dataKey="count" nameKey="Target_Outcome">
                                            {stats.outcomes.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                                        </Pie>
                                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                        <Legend layout="vertical" verticalAlign="bottom" align="center" wrapperStyle={{ paddingTop: '20px' }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 h-[450px]">
                                <div className="flex items-center justify-between mb-8">
                                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                        <Search size={18} className="text-emerald-500" />
                                        Population Mix
                                    </h3>
                                </div>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={stats.intakes}>
                                        <XAxis dataKey="Intake_Animal_Type" axisLine={false} tickLine={false} fontSize={12} />
                                        <YAxis axisLine={false} tickLine={false} fontSize={12} />
                                        <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                        <Bar dataKey="count" fill="#3B82F6" radius={[10, 10, 0, 0]} barSize={40} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* ROW 2: Trends & Intake Source */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-7xl mx-auto mt-8">
                            {/* Adoption Trends */}
                            <div className="lg:col-span-2 bg-white p-8 rounded-3xl shadow-sm border border-slate-100 h-[450px]">
                                <div className="flex items-center justify-between mb-8">
                                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                        <TrendingUp size={18} className="text-amber-500" />
                                        Adoption Trends (Monthly)
                                    </h3>
                                </div>
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={stats.trends}>
                                        <defs>
                                            <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.8} />
                                                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <XAxis dataKey="month_year" axisLine={false} tickLine={false} fontSize={12} minTickGap={30} />
                                        <YAxis axisLine={false} tickLine={false} fontSize={12} />
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                        <Area type="monotone" dataKey="count" stroke="#8B5CF6" fillOpacity={1} fill="url(#colorTrend)" strokeWidth={3} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Intake Source */}
                            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 h-[450px]">
                                <div className="flex items-center justify-between mb-8">
                                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                        <AlertCircle size={18} className="text-rose-500" />
                                        Intake Sources
                                    </h3>
                                </div>
                                <ResponsiveContainer width="100%" height="100%">
                                    <RadialBarChart innerRadius="10%" outerRadius="80%" barSize={10} data={stats.intake_types}>
                                        <RadialBar
                                            label={{ position: 'insideStart', fill: '#fff' }}
                                            background
                                            dataKey="count"
                                            cornerRadius={10}
                                        />
                                        <Legend iconSize={10} layout="vertical" verticalAlign="middle" wrapperStyle={{ right: 0 }} />
                                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                    </RadialBarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* VIEW: GALLERY */}
                {view === 'gallery' && (
                    <div className="animate-in slide-in-from-bottom-4 duration-500">
                        <div className="flex justify-between items-center mb-8">
                            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
                                <Heart className="text-red-500 fill-red-500" size={24} />
                                Available for Matching
                            </h2>
                            <span className="text-slate-400 text-sm font-medium italic">Showing {animals.length} candidates</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                            {animals.map((animal, i) => (
                                <div key={i} className="group bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden hover:shadow-2xl hover:-translate-y-2 transition-all duration-300">
                                    <div className="h-56 bg-slate-50 flex flex-col items-center justify-center relative overflow-hidden">
                                        {animal.album_file ? (
                                            <img
                                                src={animal.album_file}
                                                alt={animal.Intake_Name || 'Pet'}
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 z-10"
                                                data-animal-type={animal.Intake_Animal_Type}
                                                onError={(e) => {
                                                    const type = e.currentTarget.getAttribute('data-animal-type');
                                                    let emoji = '🐾';
                                                    if (type === 'Dog') emoji = '🐶';
                                                    else if (type === 'Cat') emoji = '🐱';
                                                    const fallback = document.createElement('div');
                                                    fallback.className = 'text-7xl group-hover:scale-125 transition-transform duration-500 z-10';
                                                    fallback.textContent = emoji;
                                                    e.currentTarget.replaceWith(fallback);
                                                }}
                                            />
                                        ) : (
                                            <div className="text-7xl group-hover:scale-125 transition-transform duration-500 z-10">
                                                {animal.Intake_Animal_Type === 'Dog' ? '🐶' : animal.Intake_Animal_Type === 'Cat' ? '🐱' : '🐾'}
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-white/80 to-transparent"></div>
                                        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-[10px] font-black text-blue-600 shadow-sm border border-slate-100 uppercase z-20">
                                            {animal.Animal_ID}
                                        </div>
                                    </div>
                                    <div className="p-6">
                                        <h3 className="font-black text-xl text-slate-800 mb-1 group-hover:text-blue-600 transition-colors">{animal.Intake_Name || 'New Arrival'}</h3>
                                        <p className="text-sm font-bold text-slate-400 mb-5 leading-tight">{animal.Intake_Breed}</p>

                                        <div className="flex flex-wrap gap-2 mb-6">
                                            <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-lg text-[10px] font-bold">{animal.Intake_Sex_upon_Intake}</span>
                                            <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider">{animal.Intake_Age_upon_Intake}</span>
                                        </div>

                                        <button
                                            onClick={() => handleGenerateAdvice(animal, i)}
                                            disabled={loadingAdviceId === getAnimalKey(animal, i)}
                                            className="w-full mb-4 bg-emerald-600 text-white py-2 rounded-xl text-xs font-black uppercase tracking-wide hover:bg-emerald-700 transition disabled:opacity-70"
                                        >
                                            {loadingAdviceId === getAnimalKey(animal, i) ? 'Preparing Guide...' : 'Get Adoption Tips'}
                                        </button>

                                        <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-2 h-2 rounded-full ${animal.Intake_Intake_Condition === 'Normal' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`}></div>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase">{animal.Intake_Intake_Condition}</span>
                                            </div>
                                            <button className="text-blue-600 text-[10px] font-black uppercase hover:underline">View Profile</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* VIEW: STREAM */}
                {view === 'stream' && (
                    <div className="animate-in fade-in duration-500 bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-8 border-b border-slate-100 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
                                <Clock className="text-slate-400" size={24} />
                                Live Intake Stream
                            </h2>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Real-time Data Fetching</span>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-100">
                                <thead className="bg-slate-50/50">
                                    <tr>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Tracking ID</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Animal</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Health</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Location</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {animals.map((animal, i) => (
                                        <tr key={i} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-8 py-6 whitespace-nowrap text-sm font-black text-blue-600 tabular-nums">{animal.Animal_ID}</td>
                                            <td className="px-8 py-6 whitespace-nowrap">
                                                <div className="flex items-center gap-3">
                                                    {animal.album_file ? (
                                                        <img
                                                            src={animal.album_file}
                                                            alt={animal.Intake_Name || 'Pet'}
                                                            className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                                                            onError={(e) => {
                                                                // Prevent infinite loop if the fallback also fails
                                                                e.currentTarget.onerror = null;
                                                                e.currentTarget.src =
                                                                    animal.Intake_Animal_Type === 'Dog'
                                                                        ? 'https://twemoji.maxcdn.com/v/latest/72x72/1f436.png'
                                                                        : 'https://twemoji.maxcdn.com/v/latest/72x72/1f431.png';
                                                            }}
                                                        />
                                                    ) : (
                                                        <span className="text-2xl">{animal.Intake_Animal_Type === 'Dog' ? '🐶' : '🐱'}</span>
                                                    )}
                                                    <div>
                                                        <div className="text-sm font-bold text-slate-800">{animal.Intake_Name || 'New Entry'}</div>
                                                        <div className="text-[10px] font-medium text-slate-400">{animal.Intake_Breed}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 whitespace-nowrap">
                                                <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-3 py-1 rounded-full">{animal.Target_Outcome}</span>
                                            </td>
                                            <td className="px-8 py-6 whitespace-nowrap">
                                                <div className="flex flex-col">
                                                    <span className={`text-[11px] font-bold ${animal.Intake_Intake_Condition === 'Normal' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                        {animal.Intake_Intake_Condition}
                                                    </span>
                                                    <span className="text-[9px] text-slate-400 uppercase">{animal.Intake_Age_upon_Intake}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 whitespace-nowrap text-[11px] font-medium text-slate-500 italic max-w-xs truncate">
                                                {animal.Intake_Found_Location}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
