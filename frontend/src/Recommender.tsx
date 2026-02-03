import { useState } from 'react';
import axios from 'axios';

interface RecommendationRequest {
    preferred_type: string;
    preferred_breed: string;
}

export default function Recommender({ onResult }: { onResult?: (filters: any) => void }) {
  const [prefs, setPrefs] = useState<RecommendationRequest>({
    preferred_type: 'Dog',
    preferred_breed: ''
  });
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await axios.post('http://localhost:3000/api/recommend', prefs);
      setResults(res.data.recommendations);
      
      // If parent callback exists, use it to update main dashboard
      if (onResult) {
          onResult({ 
              type: prefs.preferred_type, 
              // We can't filter by 'breed' easily in the main dashboard yet without exact match, 
              // so we just filter by type for now to show "similar" animals.
          });
      }
    } catch (err) {
      console.error(err);
      alert('Error fetching recommendations');
    }
    setLoading(false);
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
            {results.map((pet, i) => (
                <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-4 hover:shadow-md transition">
                    <div className="w-20 h-20 bg-slate-50 rounded-xl flex items-center justify-center text-4xl shrink-0">
                        {prefs.preferred_type === 'Dog' ? '🐶' : prefs.preferred_type === 'Cat' ? '🐱' : '🐾'}
                    </div>
                    <div>
                        <h3 className="text-lg font-black text-slate-800">{pet.name || 'Unnamed'}</h3>
                        <p className="text-sm font-medium text-slate-500">{pet.breed}</p>
                        <div className="mt-2 flex gap-2">
                            <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded-lg">{pet.age}</span>
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-1 rounded-lg">{pet.color}</span>
                        </div>
                    </div>
                </div>
            ))}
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
