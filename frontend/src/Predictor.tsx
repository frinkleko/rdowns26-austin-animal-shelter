import { useState } from 'react';
import axios from 'axios';

export default function Predictor() {
  const [form, setForm] = useState({
    animal_type: 'Dog',
    sex: 'Intact Male',
    breed: 'Labrador Retriever Mix',
    color: 'Black/White',
    condition: 'Normal'
  });
  
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.post('http://localhost:3000/api/predict', form);
      setResult(res.data);
    } catch (err) {
      console.error(err);
      alert('Prediction failed');
    }
    setLoading(false);
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">Outcome Predictor (ML)</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Form */}
        <div className="bg-white p-6 rounded-lg shadow-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Animal Type</label>
              <select name="animal_type" value={form.animal_type} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md p-2">
                <option>Dog</option>
                <option>Cat</option>
                <option>Bird</option>
                <option>Other</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700">Sex</label>
              <input name="sex" value={form.sex} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md p-2" placeholder="e.g. Intact Male" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Breed</label>
              <input name="breed" value={form.breed} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md p-2" placeholder="e.g. Pit Bull Mix" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Color</label>
              <input name="color" value={form.color} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md p-2" placeholder="e.g. Brown" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Intake Condition</label>
              <select name="condition" value={form.condition} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md p-2">
                <option>Normal</option>
                <option>Injured</option>
                <option>Aged</option>
                <option>Sick</option>
                <option>Nursing</option>
                <option>Pregnant</option>
                <option>Feral</option>
              </select>
            </div>

            <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition">
              {loading ? 'Analyzing...' : 'Predict Outcome'}
            </button>
          </form>
        </div>

        {/* Results */}
        <div>
           {result && (
             <div className="bg-white p-6 rounded-lg shadow-lg border-t-4 border-blue-500">
                <h2 className="text-2xl font-bold mb-4">Prediction Result</h2>
                <div className="text-lg mb-2">Most Likely: <span className="font-bold text-blue-600">{result.prediction}</span></div>
                
                <h3 className="font-semibold mt-4 mb-2">Probabilities:</h3>
                <div className="space-y-2">
                  {Object.entries(result.probabilities).map(([key, val]: [string, any]) => (
                    <div key={key}>
                      <div className="flex justify-between text-sm">
                        <span>{key}</span>
                        <span>{(val * 100).toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${val * 100}%` }}></div>
                      </div>
                    </div>
                  ))}
                </div>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
