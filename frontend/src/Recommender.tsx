import { useState } from 'react';
import axios from 'axios';

interface RecommendationRequest {
    preferred_type: string;
    preferred_breed: string;
}

interface RecommendationResult {
  id?: string;
  name?: string;
  breed?: string;
  color?: string;
  age?: string;
}

interface AdoptionAdvice {
  legal_notice?: string;
  weather_advice?: string;
  supplies?: string[];
  beginner_tips?: string[];
  disclaimer?: string;
}

export default function Recommender({ onResult }: { onResult?: (filters: any) => void }) {
  const [prefs, setPrefs] = useState<RecommendationRequest>({
    preferred_type: 'Dog',
    preferred_breed: ''
  });
  const [results, setResults] = useState<RecommendationResult[]>([]);
  const [adviceByPet, setAdviceByPet] = useState<Record<string, AdoptionAdvice>>({});
  const [loadingAdviceId, setLoadingAdviceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const petKey = (pet: RecommendationResult, index: number) => String(pet.id || `${pet.name || 'pet'}-${index}`);

  const handleSearch = async () => {
    setLoading(true);
    setAdviceByPet({});
    try {
      const res = await axios.post('http://localhost:3000/api/recommend', prefs);
      setResults(res.data.recommendations);

      // Also update dashboard filters while keeping this panel open.
      if (onResult) {
        onResult({
          type: prefs.preferred_type,
        });
      }
    } catch (err) {
      console.error(err);
      alert('Error fetching recommendations');
    }
    setLoading(false);
  };

  const handleGenerateAdvice = async (pet: RecommendationResult, index: number) => {
    const key = petKey(pet, index);
    setLoadingAdviceId(key);
    try {
      const res = await axios.post('http://localhost:3000/api/adoption-advice', {
        animal_id: pet.id,
        pet: {
          id: pet.id,
          name: pet.name,
          type: prefs.preferred_type,
          breed: pet.breed,
          age: pet.age,
          color: pet.color
        },
        location: 'Austin, Texas',
        adopter_profile: {
          first_time_owner: true
        }
      });

      setAdviceByPet(prev => ({ ...prev, [key]: res.data.advice || {} }));
    } catch (err: any) {
      console.error(err);
      const message = err?.response?.data?.error || 'Failed to generate adoption tips';
      alert(message);
    }
    setLoadingAdviceId(null);
  };

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-black text-slate-800 mb-2">Find Your Perfect Match</h1>
        <p className="text-slate-500">Tell us what you're looking for, and our AI will find the best candidates.</p>
      </div>
      
      {/* Search Bar */}
      <div className="bg-white p-6 rounded-2xl shadow-lg border border-slate-100 mb-8 flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">I am looking for a...</label>
                <select 
                value={prefs.preferred_type}
                onChange={e => setPrefs({...prefs, preferred_type: e.target.value})}
                className="w-full bg-slate-50 border-slate-200 rounded-xl p-3 font-bold text-slate-700 focus:ring-4 focus:ring-blue-100 transition"
                >
                    <option>Dog</option>
                    <option>Cat</option>
                    <option>Bird</option>
                    <option>Other</option>
                </select>
            </div>
            <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Preferred Breed (Optional)</label>
                <input 
                type="text" 
                placeholder="e.g. Retriever"
                value={prefs.preferred_breed}
                onChange={e => setPrefs({...prefs, preferred_breed: e.target.value})}
                className="w-full bg-slate-50 border-slate-200 rounded-xl p-3 font-bold text-slate-700 focus:ring-4 focus:ring-blue-100 transition"
                />
            </div>
        </div>
        <button 
            onClick={handleSearch} 
            disabled={loading}
            className="w-full bg-blue-600 text-white py-4 rounded-xl font-black text-lg hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-200 transition-all active:scale-[0.98]"
        >
            {loading ? 'Analyzing...' : 'Find My Pet!'}
        </button>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-1 gap-6">
            {results.map((pet, i) => {
                const key = petKey(pet, i);
                const advice = adviceByPet[key];
                return (
                <div key={key} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:shadow-md transition">
                    <div className="flex items-center gap-4">
                        <div className="w-20 h-20 bg-slate-50 rounded-xl flex items-center justify-center text-4xl shrink-0">
                            {prefs.preferred_type === 'Dog' ? '🐶' : prefs.preferred_type === 'Cat' ? '🐱' : '🐾'}
                        </div>
                        <div className="flex-1">
                            <h3 className="text-lg font-black text-slate-800">{pet.name || 'Unnamed'}</h3>
                            <p className="text-sm font-medium text-slate-500">{pet.breed}</p>
                            <div className="mt-2 flex gap-2">
                                <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded-lg">{pet.age}</span>
                                <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-1 rounded-lg">{pet.color}</span>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={() => handleGenerateAdvice(pet, i)}
                        disabled={loadingAdviceId === key}
                        className="mt-4 w-full bg-emerald-600 text-white py-2 rounded-xl font-bold hover:bg-emerald-700 transition disabled:opacity-70"
                    >
                        {loadingAdviceId === key ? 'Generating tips...' : 'Get Adoption Tips'}
                    </button>

                    {advice && (
                        <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-sm text-slate-700 space-y-2">
                            {advice.legal_notice && (
                                <p><span className="font-bold text-slate-900">Legal:</span> {advice.legal_notice}</p>
                            )}
                            {advice.weather_advice && (
                                <p><span className="font-bold text-slate-900">Weather:</span> {advice.weather_advice}</p>
                            )}
                            {Array.isArray(advice.supplies) && advice.supplies.length > 0 && (
                                <p><span className="font-bold text-slate-900">Supplies:</span> {advice.supplies.join(', ')}</p>
                            )}
                            {Array.isArray(advice.beginner_tips) && advice.beginner_tips.length > 0 && (
                                <p><span className="font-bold text-slate-900">Tips:</span> {advice.beginner_tips.join(' | ')}</p>
                            )}
                            {advice.disclaimer && (
                                <p className="text-xs text-slate-500">{advice.disclaimer}</p>
                            )}
                        </div>
                    )}
                    </div>
                );
            })}
            {results.length === 0 && !loading && (
                <div className="text-center py-10 text-slate-400 italic">
                    matches will appear here...
                </div>
            )}
        </div>
      </div>
    </div>
  );
}
