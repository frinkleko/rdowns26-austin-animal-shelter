import { useState } from 'react';
import { LayoutDashboard, Heart, Activity, X, Menu } from 'lucide-react';
import Dashboard from './Dashboard';
import Predictor from './Predictor';
import Recommender from './Recommender';

function App() {
  const [activePanel, setActivePanel] = useState<'none' | 'predictor' | 'recommender'>('none');
  const [highlightFilters, setHighlightFilters] = useState<any>(null);

  const togglePanel = (panel: 'predictor' | 'recommender') => {
    setActivePanel(activePanel === panel ? 'none' : panel);
  };

  const handleSmartFilter = (filters: any) => {
      setHighlightFilters(filters);
      setActivePanel('none');
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 font-sans overflow-hidden">
      
      {/* 1. TOP NAVIGATION BAR */}
      <header className="bg-white border-b border-slate-200 h-16 shrink-0 px-6 flex items-center justify-between z-50 shadow-sm relative">
        <div className="flex items-center gap-3">
            <div className="bg-blue-600 text-white p-1.5 rounded-lg">
                <LayoutDashboard size={20} />
            </div>
            <span className="text-xl font-black text-slate-800 tracking-tight">Pets Go <span className="text-blue-600">Home</span></span>
        </div>

        <nav className="flex items-center gap-4">
            <button 
                onClick={() => setActivePanel('none')}
                className="hidden md:flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-800 transition-colors"
            >
                Dashboard
            </button>
            <div className="h-4 w-px bg-slate-200 hidden md:block"></div>
            
            <button 
                onClick={() => togglePanel('predictor')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    activePanel === 'predictor' 
                    ? 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
            >
                <Activity size={16} />
                <span>Predictor</span>
            </button>

            <button 
                onClick={() => togglePanel('recommender')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    activePanel === 'recommender' 
                    ? 'bg-pink-50 text-pink-600 ring-1 ring-pink-200' 
                    : 'bg-slate-900 text-white hover:bg-slate-700 shadow-md hover:shadow-lg'
                }`}
            >
                <Heart size={16} className={activePanel === 'recommender' ? 'fill-pink-600' : 'fill-white'} />
                <span>Find a Pet</span>
            </button>
        </nav>
      </header>

      {/* 2. MAIN CONTENT LAYER */}
      <div className="flex-1 relative overflow-hidden">
          
          {/* Backdrop Overlay */}
          <div 
            className={`absolute inset-0 bg-slate-900/20 backdrop-blur-sm z-30 transition-opacity duration-300 pointer-events-none ${
                activePanel !== 'none' ? 'opacity-100' : 'opacity-0'
            }`}
            onClick={() => setActivePanel('none')}
          />

          {/* DASHBOARD */}
          <div className="h-full w-full">
            <Dashboard externalFilters={highlightFilters} />
          </div>

          {/* 3. SLIDE-OVER PANELS (Right Side) */}
          <div 
            className={`absolute inset-y-0 right-0 w-full md:w-[500px] bg-white shadow-2xl z-40 transform transition-transform duration-300 ease-in-out border-l border-slate-200 ${
                activePanel !== 'none' ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
              <div className="h-full flex flex-col">
                  {/* Panel Header */}
                  <div className="flex items-center justify-between p-6 border-b border-slate-100">
                      <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                          {activePanel === 'predictor' ? <Activity className="text-emerald-500"/> : <Heart className="text-pink-500 fill-pink-500"/>}
                          {activePanel === 'predictor' ? 'Outcome Predictor' : 'Find Your Match'}
                      </h2>
                      <button 
                        onClick={() => setActivePanel('none')}
                        className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition"
                      >
                          <X size={20} />
                      </button>
                  </div>
                  
                  {/* Panel Content */}
                  <div className="flex-1 overflow-y-auto bg-slate-50/50">
                      {activePanel === 'predictor' && <Predictor onResult={handleSmartFilter} />}
                      {activePanel === 'recommender' && <Recommender onResult={handleSmartFilter} />}
                  </div>
              </div>
          </div>
      </div>
    </div>
  );
}

export default App;
