import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, setDoc, setLogLevel } from 'firebase/firestore';

// --- Firebase Config ---
// Globale Variablen, die von der Umgebung bereitgestellt werden
const firebaseConfigJson = typeof __firebase_config !== 'undefined' ? __firebase_config : '{}';
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
const globalAppId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// --- MessageBox Component ---
function MessageBox({ text, onHide }) {
  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4"
      onClick={onHide} // Schließt bei Klick auf den Hintergrund
    >
      <div 
        className="bg-amber-50 rounded-xl shadow-2xl p-8 max-w-sm w-full border-4 border-stone-800 text-center"
        onClick={(e) => e.stopPropagation()} // Verhindert Schließen bei Klick auf die Box selbst
      >
        <p className="text-xl font-semibold text-stone-800 mb-6">{text}</p>
        <button
          onClick={onHide}
          className="bg-stone-700 hover:bg-stone-800 text-amber-100 font-bold py-2 px-6 rounded-full shadow-lg transition duration-300 transform hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-stone-500"
        >
          OK
        </button>
      </div>
    </div>
  );
}

// --- Counter Component ---
function Counter({ initialTitle, currentCount, onCountChange, onTitleChange, onRemove, onReset }) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(initialTitle);

  useEffect(() => {
    setTitle(initialTitle); // Synchronisiert Titel, wenn er sich von außen ändert (z.B. Reset)
  }, [initialTitle]);

  const handleTitleBlur = () => {
    setIsEditing(false);
    onTitleChange(title);
  };

  const handleTitleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleTitleBlur();
    }
  };

  return (
    <div className="p-6 rounded-xl shadow-2xl bg-amber-100 border-4 border-stone-700 flex flex-col items-center relative">
      {/* Remove Button */}
      <button
        onClick={onRemove}
        className="absolute top-2 right-2 bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-lg font-bold shadow-sm hover:bg-red-700 transition duration-200"
        aria-label="Zähler entfernen"
      >
        &times;
      </button>

      {isEditing ? (
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={handleTitleBlur}
          onKeyDown={handleTitleKeyDown}
          className="w-full p-1 text-center text-2xl font-semibold bg-white border-2 border-stone-400 rounded-md focus:outline-none focus:ring-2 focus:ring-stone-600 mt-4"
          autoFocus
        />
      ) : (
        <h2 
          className="text-2xl font-semibold text-stone-800 mb-5 text-center cursor-pointer min-h-[3rem] flex items-center justify-center mt-4"
          onClick={() => setIsEditing(true)}
          title="Klicken zum Bearbeiten"
        >
          {title || 'Titel eingeben'}
        </h2>
      )}
      <p className="text-7xl font-extrabold text-stone-900 my-4 drop-shadow-sm">{currentCount}</p>
      <div className="flex justify-center items-center space-x-4 w-full">
        {/* Decrement Button */}
        <button
          onClick={() => onCountChange(currentCount - 1)}
          className="bg-stone-700 text-amber-100 rounded-full w-14 h-14 flex items-center justify-center text-4xl font-bold shadow-md hover:bg-stone-800 transition duration-300 transform hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-stone-500"
          aria-label="Verringern"
        >
          -
        </button>
        {/* Reset Button */}
        <button
          onClick={onReset}
          className="bg-gray-400 text-white rounded-full w-10 h-10 flex items-center justify-center text-lg font-bold shadow-md hover:bg-gray-600 transition"
          aria-label="Zähler auf 0 zurücksetzen"
        >
          0
        </button>
        {/* Increment Button */}
        <button
          onClick={() => onCountChange(currentCount + 1)}
          className="bg-stone-700 text-amber-100 rounded-full w-14 h-14 flex items-center justify-center text-4xl font-bold shadow-md hover:bg-stone-800 transition duration-300 transform hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-stone-500"
          aria-label="Erhöhen"
        >
          +
        </button>
      </div>
    </div>
  );
}

// --- MissionField Component ---
function MissionField({ mission, onCollectionValueChange, onComplete, onReset }) {
  const { id, text, score, type, collectionValue, minCollectionValue, maxCollectionValue, step } = mission;

  const handleIncrement = () => {
    const newVal = Math.min(collectionValue + (step || 1), maxCollectionValue);
    onCollectionValueChange(newVal);
  };

  const handleDecrement = () => {
    const newVal = Math.max(collectionValue - (step || 1), minCollectionValue);
    onCollectionValueChange(newVal);
  };

  const scoreText = type === 'collection' ? `${minCollectionValue}-${maxCollectionValue} Pkt.` : `${score} Pkt.`;
  const displayValue = type === 'collection' ? collectionValue : score;
  const stepVal = step || 1;
  const minVal = minCollectionValue !== undefined ? minCollectionValue : 0;
  
  const isValidStep = (collectionValue - minVal) % stepVal === 0;
  const isValueInRange = collectionValue >= minVal && collectionValue <= maxCollectionValue;
  const canComplete = (type === 'fixed' && text !== 'Wähle Missionen aus' && text !== 'Keine Missionen verfügbar') || (type === 'collection' && isValidStep && isValueInRange);

  return (
    <div className="p-5 rounded-xl shadow-lg bg-pink-50 border-2 border-pink-300 flex flex-col justify-between min-h-[180px]">
      <div>
        <p className="text-lg font-semibold text-pink-900 mb-2">{text}</p>
        <p className="text-sm font-medium text-pink-700 mb-3">({scoreText})</p>
      </div>
      
      {type === 'collection' ? (
        <div className="flex items-center justify-center space-x-4 my-3">
          <button
            onClick={handleDecrement}
            disabled={collectionValue <= minVal}
            className="bg-pink-600 text-white rounded-full w-10 h-10 flex items-center justify-center text-2xl font-bold shadow-md hover:bg-pink-700 transition disabled:opacity-50"
            aria-label="Sammelwert verringern"
          >
            -
          </button>
          <span className={`text-4xl font-extrabold ${!isValidStep || !isValueInRange ? 'text-red-500' : 'text-pink-900'}`}>
            {displayValue}
          </span>
          <button
            onClick={handleIncrement}
            disabled={collectionValue >= maxCollectionValue}
            className="bg-pink-600 text-white rounded-full w-10 h-10 flex items-center justify-center text-2xl font-bold shadow-md hover:bg-pink-700 transition disabled:opacity-50"
            aria-label="Sammelwert erhöhen"
          >
            +
          </button>
        </div>
      ) : (
         <div className="flex items-center justify-center my-3">
            <span className="text-4xl font-extrabold text-pink-900">{displayValue}</span>
         </div>
      )}

      <div className="flex justify-between items-center mt-2">
        <button
          onClick={onReset}
          className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-full shadow-md transition duration-300"
          title="Mission zurücksetzen & Slot leeren"
        >
          X
        </button>
        <button
          onClick={onComplete}
          disabled={!canComplete}
          className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full shadow-md transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          title="Mission abschließen"
        >
          ✓
        </button>
      </div>
    </div>
  );
}

// --- ScoreCell Component ---
function ScoreCell({ title, bgColor, textColor, currentCount, onCountChange }) {
  // Stellt sicher, dass der Zähler nicht unter 0 geht
  const handleDecrement = () => {
    onCountChange(Math.max(0, currentCount - 1));
  };
  const handleIncrement = () => {
    onCountChange(currentCount + 1);
  };
  
  return (
    <div className={`p-4 rounded-xl shadow-lg ${bgColor} flex flex-col items-center justify-between min-h-[160px]`}>
      <h3 className={`text-xl font-semibold ${textColor} mb-3 text-center`}>{title}</h3>
      <p className={`text-5xl font-extrabold ${textColor} my-2`}>{currentCount}</p>
      <div className="flex justify-center items-center space-x-3 mt-2">
        <button
          onClick={handleDecrement}
          className="bg-white bg-opacity-20 text-white rounded-full w-8 h-8 flex items-center justify-center text-xl font-bold shadow-sm hover:bg-opacity-30 transition"
          aria-label={`${title} verringern`}
        >
          -
        </button>
        <button
          onClick={handleIncrement}
          className="bg-white bg-opacity-20 text-white rounded-full w-8 h-8 flex items-center justify-center text-xl font-bold shadow-sm hover:bg-opacity-30 transition"
          aria-label={`${title} erhöhen`}
        >
          +
        </button>
      </div>
    </div>
  );
}

// --- GadgetButton Component ---
function GadgetButton({ title, isActive, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className={`w-full h-16 p-2 rounded-lg shadow-md transition duration-300 transform focus:outline-none focus:ring-4 focus:ring-stone-500 text-sm md:text-base
        ${isActive 
          ? 'bg-stone-700 text-white font-bold shadow-inner' 
          : 'bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold border-2 border-stone-400'
        }
      `}
    >
      {title}
    </button>
  );
}


// --- Hauptkomponente der Anwendung ---
function App() {
  // Zustand für die Spieler-ID (wird als Schlüssel für die Daten verwendet)
  const [playerID, setPlayerID] = useState(''); // Startet leer
  
  // WICHTIG: Erzeugt einen sanitisierten, portablen Schlüssel für Firestore aus der playerID
  const documentKey = useMemo(() => playerID.trim().toLowerCase().replace(/[^a-z0-9]/gi, '_'), [playerID]);

  // Zustände für alle Daten, die an die Spieler-ID gebunden werden sollen
  const [serieValue, setSerieValue] = useState(1);
  const [counters, setCounters] = useState([]);
  const [verteiltScore, setVerteiltScore] = useState(0);
  const [serieScore, setSerieScore] = useState(0);
  const [sonderScore, setSonderScore] = useState(0);
  const [missionenScore, setMissionenScore] = useState(0);
  const [gameHistory, setGameHistory] = useState([]);
  const [totalScoreSum, setTotalScoreSum] = useState(0);
  const [messageBox, setMessageBox] = useState({ visible: false, text: '' });
  
  // Gadget-Zustände
  const [gadgetStates, setGadgetStates] = useState({});
  const [manualGadgetCounterAdjustment, setManualGadgetCounterAdjustment] = useState(0);
  
  // Abgeleiteter Zustand für den Gadget-Zähler
  const displayedGadgetCounter = useMemo(() => {
    return Object.values(gadgetStates).filter(Boolean).length + manualGadgetCounterAdjustment;
  }, [gadgetStates, manualGadgetCounterAdjustment]);

  // Zustände für die Missionenfelder
  const [missions, setMissions] = useState(() => ([
    { id: 'mission1', text: 'Wähle Missionen aus', score: 1, type: 'fixed', collectionValue: 0, minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { id: 'mission2', text: 'Wähle Missionen aus', score: 1, type: 'fixed', collectionValue: 0, minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
  ]));
  
  // Zustand zur Speicherung von erfolgreich abgeschlossenen Missionen (für Ausschluss beim Ziehen)
  const [completedMissionTexts, setCompletedMissionTexts] = useState([]);

  // Firebase-Zustände
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isLoadedFromServer, setIsLoadedFromServer] = useState(false);
  const [appId, setAppId] = useState(globalAppId);

  // Refs
  const saveTimeoutRef = useRef(null);
  const isInitialLoadRef = useRef(true); // Verhindert Speichern beim ersten Laden

  // Liste aller verfügbaren Missionen (wie vom Benutzer bereitgestellt)
  const allAvailableMissions = useMemo(() => ([
    { text: 'X Runden nichts verteilt', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 2 },
    { text: 'X Runden nichts getrunken', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 2 },
    { text: 'Serie = Punkte', score: 4, type: 'collection', minCollectionValue: 1, maxCollectionValue: 4, step: 1 },
    { text: 'X gleiche Klasse in Folge', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X Schilder gezogen', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X verschiedene Klassen', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X eigene Getränke geleert', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X mal geblockt', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X Runden nur an 1 verteilt', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X Gegnerdrinks durch dich geleert', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X Ausrüstungen eingesetzt', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X Quickshots eingesetzt', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'X Quickshots getrunken', score: 6, type: 'collection', minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { text: 'alles richtig angesagt', score: 3, type: 'fixed' },
    { text: 'alles falsch angesagt', score: 3, type: 'fixed' },
    { text: '2 Ausrüstungen gleichzeitig gespielt', score: 3, type: 'fixed' },
    { text: '≥ 9 geblockt', score: 3, type: 'fixed' },
    { text: '≥ 9 auf einmal verteilt', score: 3, type: 'fixed' },
    { text: 'Spiel mit ≥ 6 Quickshots', score: 3, type: 'fixed' },
    { text: '0 Gadgets', score: 3, type: 'fixed' },
    { text: 'nicht bester Verteiler & nicht beste Serie', score: 3, type: 'fixed' },
    { text: 'Spiel mit 2 Boostern gleichzeitig', score: 3, type: 'fixed' },
    { text: 'Mission 3 Spiele lang behalten', score: 3, type: 'fixed' },
    { text: 'Spiegel erhalten', score: 2, type: 'fixed' },
    { text: 'am meisten getrunken', score: 2, type: 'fixed' },
    { text: 'am wenigsten verteilt', score: 2, type: 'fixed' },
    { text: 'Schlücke immer aufgeteilt', score: 2, type: 'fixed' },
    { text: '≥ 3er Serie', score: 2, type: 'fixed' },
    { text: '≥ 6 auf einmal verteilt', score: 2, type: 'fixed' },
    { text: 'Reduktion eingesetzt', score: 2, type: 'fixed' }, // Angepasst, um dem Button-Titel zu entsprechen
    { text: '2 Runden nichts getrunken', score: 2, type: 'fixed' },
    { text: 'am wenigsten getrunken', score: 2, type: 'fixed' },
    { text: 'mehr als 4 Karten', score: 2, type: 'fixed' },
    { text: '≥ 6 geblockt', score: 2, type: 'fixed' },
    { text: 'mehr als 1 x gewechselt', score: 2, type: 'fixed' },
    { text: 'nur an links verteilt', score: 2, type: 'fixed' },
    { text: 'nur an rechts verteilt', score: 2, type: 'fixed' },
    { text: '≥4 Gadgets gleichzeitig', score: 2, type: 'fixed' },
    { text: '≥ 25 gesamt verteilt', score: 2, type: 'fixed' },
    { text: 'mind. 2 Schilde', score: 2, type: 'fixed' },
    { text: '1 Runde nichts verteilt', score: 1, type: 'fixed' },
    { text: 'Wechsel behalten', score: 1, type: 'fixed' },
    { text: 'Schild behalten', score: 1, type: 'fixed' },
    { text: 'Ausrüstung eingesetzt', score: 1, type: 'fixed' },
    { text: 'Booster erspielt', score: 1, type: 'fixed' },
    { text: 'Spiel mit Magier', score: 1, type: 'fixed' },
    { text: 'Spiel mit Robot', score: 1, type: 'fixed' },
    { text: 'Spiel mit Beast', score: 1, type: 'fixed' },
    { text: 'Spiel mit Krone', score: 1, type: 'fixed' },
    { text: 'Spiel mit Krieger', score: 1, type: 'fixed' },
    { text: 'Spiel mit Goblin', score: 1, type: 'fixed' },
    { text: 'Spiel mit Stratege', score: 1, type: 'fixed' },
    { text: 'Spiel mit -1', score: 1, type: 'fixed' },
    { text: '1 Schild entfernen', score: 1, type: 'fixed' },
    { text: 'bester Verteiler', score: 1, type: 'fixed' },
    { text: 'Gegner leert durch dich', score: 1, type: 'fixed' },
    { text: '1 Schild erhalten+1', score: 1, type: 'fixed' },
    { text: 'Spiel mit +1', score: 1, type: 'fixed' },
    { text: 'Spiel mit x2', score: 1, type: 'fixed' },
    { text: 'Spiel mit Quickshots', score: 1, type: 'fixed' },
  ]), []);

  // --- Standard-Zustände ---
  const defaultCounters = [
    { id: 'c1', title: 'Verteilt an Spieler 1', count: 0 },
    { id: 'c2', title: 'Verteilt an Spieler 2', count: 0 },
    { id: 'c3', title: 'Verteilt an Spieler 3', count: 0 },
  ];
  const defaultMissions = [
    { id: 'mission1', text: 'Wähle Missionen aus', score: 1, type: 'fixed', collectionValue: 0, minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
    { id: 'mission2', text: 'Wähle Missionen aus', score: 1, type: 'fixed', collectionValue: 0, minCollectionValue: 0, maxCollectionValue: 6, step: 1 },
  ];

  // Funktion zum Anzeigen der Message Box
  const showMessageBox = (text) => {
    setMessageBox({ visible: true, text });
  };

  // Funktion zum Ausblenden der Message Box
  const hideMessageBox = () => {
    setMessageBox({ visible: false, text: '' });
  };

  // --- Gadget / Score Logik ---

  // Definition der Ausrüstungs-Buttons
  const gadgetButtonsData = useMemo(() => ([
    { id: 'shield', title: 'Schild' },
    { id: 'booster', title: 'Schild entf.' }, 
    { id: 'natural', title: 'Reduktion' },   
    { id: 'mirror', title: 'Spiegel' },
    { id: 'minusOne', title: '-1' },
    { id: 'plusOne', title: '+1' },
    { id: 'timesTwo', title: 'x2' },
    { id: 'quickshot', title: 'Quickshot' },
  ]), []);

  // Handler für manuelle Anpassung des Gadget-Zählers (nimmt Delta: +1 oder -1)
  const handleManualGadgetCounterChange = useCallback((adjustment) => {
    setManualGadgetCounterAdjustment(prev => {
        const activeGadgetsCount = Object.values(gadgetStates).filter(Boolean).length;
        const newManualValue = prev + adjustment;
        
        // Verhindert, dass der Gesamtwert unter Null fällt
        if (activeGadgetsCount + newManualValue < 0) return prev; 
        
        return newManualValue; 
    });
  }, [gadgetStates]);

  // Handler für das Umschalten von Gadget-Zuständen
  const handleGadgetToggle = useCallback((id) => {
    setGadgetStates(prev => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);

  // Definition der Score-Zellen (hängt von Zuständen und Handlern ab)
  const scoreCellsData = useMemo(() => ([
    {
      id: 'verteilt',
      title: 'Verteilt',
      bgColor: 'bg-red-600',
      textColor: 'text-white',
      currentCount: verteiltScore,
      onCountChange: setVerteiltScore,
    },
    {
      id: 'serie',
      title: 'Serie',
      bgColor: 'bg-blue-600',
      textColor: 'text-white',
      currentCount: serieScore,
      onCountChange: setSerieScore,
    },
    {
      id: 'sonder',
      title: 'Sonder',
      bgColor: 'bg-green-600',
      textColor: 'text-white',
      currentCount: sonderScore,
      onCountChange: setSonderScore,
    },
    {
      id: 'missionen',
      title: 'Missionen',
      bgColor: 'bg-pink-600',
      textColor: 'text-white',
      currentCount: missionenScore,
      onCountChange: setMissionenScore,
    },
    {
      id: 'gadgets',
      title: 'Gadgets',
      bgColor: 'bg-stone-600', // Dunkelbraun für Gadgets
      textColor: 'text-white',
      currentCount: displayedGadgetCounter,
      // Leitet die Änderung des Gesamtzählers an die manuelle Anpassung weiter
      onCountChange: (newCount) => {
        const adjustment = newCount - displayedGadgetCounter;
        handleManualGadgetCounterChange(adjustment);
      },
    },
  ]), [verteiltScore, serieScore, sonderScore, missionenScore, displayedGadgetCounter, handleManualGadgetCounterChange]);

  // Hilfsfunktion: Eine zufällige Mission aus dem verfügbaren Pool holen.
  // Schließt Missionen aus, die in `excludeTexts` (temporär) oder `completedMissionTexts` (dauerhaft) sind.
  const getRandomAvailableMission = useCallback((excludeTexts = []) => {
      // Kombiniere temporäre Ausschlüsse mit den permanent abgeschlossenen Missionen.
      const combinedExclusions = new Set([...excludeTexts, ...completedMissionTexts]); 
      
      const potentialMissions = allAvailableMissions.filter(
          m => !combinedExclusions.has(m.text) 
      );

      if (potentialMissions.length === 0) {
          return null; // Keine weiteren Missionen verfügbar
      }
      const randomIndex = Math.floor(Math.random() * potentialMissions.length);
      const newMission = potentialMissions[randomIndex];
      
      const startValue = newMission.type === 'collection' && newMission.minCollectionValue !== undefined
          ? newMission.minCollectionValue
          : 0;

      return {
          ...newMission,
          collectionValue: newMission.type === 'collection' ? startValue : 0, 
      };
  }, [completedMissionTexts, allAvailableMissions]);


  // Funktion zum Zurücksetzen aller spielrelevanten Zustände (Groß-Reset)
  const resetAllStates = useCallback(() => {
    setCounters(defaultCounters);
    setVerteiltScore(0);
    setSerieScore(0);
    setSonderScore(0);
    setMissionenScore(0);
    setGameHistory([]);
    setSerieValue(1);
    setMissions(defaultMissions); // Nutzt die Placeholder
    // Wichtig: Beim Spiel-Reset wird das Array der abgeschlossenen Missionen geleert
    setCompletedMissionTexts([]); 
    setGadgetStates({});
    setManualGadgetCounterAdjustment(0);
    showMessageBox("Spiel-Zustand wurde zurückgesetzt. Alle abgeschlossenen Missionen sind nun wieder verfügbar.");
  }, []); // useCallback, da es in useEffects verwendet wird

  // Funktion zum Setzen aller Zustände aus einem Firestore-Dokument
  const setAllStatesFromDoc = (data) => {
    setCounters(data.counters || defaultCounters);
    setVerteiltScore(data.verteiltScore || 0);
    setSerieScore(data.serieScore || 0);
    setSonderScore(data.sonderScore || 0);
    setMissionenScore(data.missionenScore || 0);
    setGameHistory(data.gameHistory || []);
    setSerieValue(data.serieValue || 1);
    setMissions(data.missions || defaultMissions);
    setCompletedMissionTexts(data.completedMissionTexts || []); // Lädt abgeschlossene Missionen
    setGadgetStates(data.gadgetStates || {});
    setManualGadgetCounterAdjustment(data.manualGadgetCounterAdjustment || 0);
  };

  // --- Firebase Auth Effekt ---
  useEffect(() => {
    setAppId(globalAppId);
    
    try {
      const firebaseConfig = JSON.parse(firebaseConfigJson);
      if (Object.keys(firebaseConfig).length === 0) {
        console.error("Firebase config is empty.");
        setIsAuthReady(true); // Verhindert Hängenbleiben
        return;
      }
      
      const app = initializeApp(firebaseConfig);
      const _auth = getAuth(app);
      const _db = getFirestore(app);
      setLogLevel('debug');
      setDb(_db);
      setAuth(_auth);

      const unsubscribe = onAuthStateChanged(_auth, async (user) => {
        if (user) {
          setUserId(user.uid);
        } else {
          try {
            if (initialAuthToken) {
              await signInWithCustomToken(_auth, initialAuthToken);
            } else {
              // Sign in Anonymously is mandatory to allow public data write access
              await signInAnonymously(_auth);
            }
          } catch (authError) {
            console.error("Firebase Auth Error:", authError);
          }
        }
        setIsAuthReady(true);
      });
      return () => unsubscribe();
    } catch (e) {
      console.error("Error initializing Firebase or parsing config:", e);
      setIsAuthReady(true); // Erlaube der App, in einem begrenzten Zustand zu laufen
    }
  }, []);

  // --- Firebase Data Lade-Effekt (onSnapshot) ---
  useEffect(() => {
    // Stoppe, wenn Firebase oder die erforderliche documentKey nicht verfügbar ist
    if (!isAuthReady || !db || !userId || !documentKey) {
      setIsLoadedFromServer(false);
      // Setzt die UI-Zustände auf Standard, wenn kein gültiger Name eingegeben wurde
      if (!documentKey) { 
        setCounters(defaultCounters);
        setVerteiltScore(0);
        setSerieScore(0);
        setSonderScore(0);
        setMissionenScore(0);
        setGameHistory([]);
        setSerieValue(1);
        setMissions(defaultMissions);
        setCompletedMissionTexts([]);
        setGadgetStates({});
        setManualGadgetCounterAdjustment(0);
      }
      isInitialLoadRef.current = true;
      return;
    }

    isInitialLoadRef.current = true; // Als initialen Ladevorgang markieren
    setIsLoadedFromServer(false);
    
    // NEUER PFAD: Öffentliche Daten, verwendet den sanierten Namen als Dokument-ID
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'kneipenschach_games', documentKey);

    const unsubscribe = onSnapshot(docRef, (doc) => {
      if (doc.exists()) {
        setAllStatesFromDoc(doc.data());
      } else {
        // Doc existiert nicht, setzen wir alles auf Standardwerte
        setCounters(defaultCounters);
        setVerteiltScore(0);
        setSerieScore(0);
        setSonderScore(0);
        setMissionenScore(0);
        setGameHistory([]);
        setSerieValue(1);
        setMissions(defaultMissions);
        setCompletedMissionTexts([]);
        setGadgetStates({});
        setManualGadgetCounterAdjustment(0);
      }
      setIsLoadedFromServer(true);
      // Ref *nach* dem ersten Laden/Zurücksetzen setzen
      setTimeout(() => { isInitialLoadRef.current = false; }, 0);
    }, (error) => {
      console.error("Error with onSnapshot:", error);
      setIsLoadedFromServer(true); // App fortsetzen lassen
      setTimeout(() => { isInitialLoadRef.current = false; }, 0);
    });

    return () => unsubscribe(); // Listener bei Bereinigung trennen
  }, [db, userId, documentKey, isAuthReady, appId]); // Abhängigkeit von documentKey ist entscheidend

  // --- Firebase Data Speicher-Effekt (Debounced) ---
  useEffect(() => {
    // Nicht beim ersten Render-Zyklus oder wenn nicht geladen
    if (isInitialLoadRef.current || !isLoadedFromServer || !isAuthReady || !db || !userId || !documentKey) {
      return;
    }
    
    // Vorherigen Timeout löschen
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Neuen Timeout zum Debouncen setzen
    saveTimeoutRef.current = setTimeout(async () => {
      if (!isAuthReady || !db || !userId || !documentKey) {
         console.log("Speichern abgebrochen, Auth/DB nicht bereit oder kein Name eingegeben.");
         return;
      }
      
      // NEUER PFAD: Öffentliche Daten, verwendet den sanierten Namen als Dokument-ID
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'kneipenschach_games', documentKey);
      const dataToSave = {
        counters,
        verteiltScore,
        serieScore,
        sonderScore,
        missionenScore,
        gameHistory,
        serieValue,
        missions,
        completedMissionTexts, // Speichern des Zustands der abgeschlossenen Missionen
        gadgetStates,
        manualGadgetCounterAdjustment,
        // Berechnete Werte zur Referenz speichern
        totalScoreSum,
      };

      try {
        await setDoc(docRef, dataToSave); // setDoc (überschreibt) statt merge
        // console.log("Daten gespeichert für Spieler:", documentKey);
      } catch (error) {
        console.error("Fehler beim Speichern des Dokuments:", error);
      }
    }, 1000); // 1 Sekunde Debounce

    // Aufräumen beim Unmount
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [
    // Alle Zustands-Abhängigkeiten
    counters, verteiltScore, serieScore, sonderScore, missionenScore,
    gameHistory, serieValue,
    missions, completedMissionTexts, totalScoreSum,
    gadgetStates, manualGadgetCounterAdjustment, 
    // Firebase-Abhängigkeiten
    db, isAuthReady, userId, documentKey, isLoadedFromServer, appId
  ]);


  // Effekt zur Berechnung der Gesamtscore-Summe
  useEffect(() => {
    const sum = (verteiltScore || 0) + (serieScore || 0) + (sonderScore || 0) + (missionenScore || 0) + (displayedGadgetCounter || 0);
    setTotalScoreSum(sum);
  }, [verteiltScore, serieScore, sonderScore, missionenScore, displayedGadgetCounter]);


  // Handler für Änderungen am Serie-Schieberegler
  const handleSerieChange = (event) => {
    setSerieValue(parseInt(event.target.value));
  };

  // Handler für Änderungen an einem dynamischen Zähler
  const handleCounterChange = (id, newCount) => {
    setCounters(prevCounters =>
      prevCounters.map(counter =>
        counter.id === id ? { ...counter, count: Math.max(0, newCount) } : counter // Verhindert negative Zahlen
      )
    );
  };

  // Handler für Titeländerungen an einem dynamischen Zähler
  const handleCounterTitleChange = (id, newTitle) => {
    setCounters(prevCounters =>
      prevCounters.map(counter =>
        counter.id === id ? { ...counter, title: newTitle } : counter
      )
    );
  };

  // Funktion zum Hinzufügen eines neuen Zählers
  const addCounter = () => {
    const newId = `c${Date.now()}`; // Eindeutige ID generieren
    const newTitle = `Neuer Spieler ${counters.length + 1}`;
    setCounters(prevCounters => [...prevCounters, { id: newId, title: newTitle, count: 0 }]);
  };

  // Funktion zum Entfernen eines Zählers
  const removeCounter = (id) => {
    setCounters(prevCounters => prevCounters.filter(counter => counter.id !== id));
  };


  // Handler für Änderungen am Collection-Zähler einer Mission
  const handleCollectionValueChange = (id, newValue) => {
    setMissions(prevMissions =>
        prevMissions.map(mission =>
            mission.id === id ? { ...mission, collectionValue: newValue } : mission
        )
    );
  };

  // Funktion zum unabhängigen Ziehen einer neuen Mission in einen Slot
  const handleNewMissionDraw = useCallback((missionId) => {
    // 1. Finde die Texte der bereits im UI angezeigten Missionen (die nicht die aktuelle ist)
    const existingMissionTexts = missions
        .filter(m => m.id !== missionId && m.text !== 'Wähle Missionen aus' && m.text !== 'Keine Missionen verfügbar')
        .map(m => m.text);

    // 2. Hole eine neue Mission, schließe dabei die andere *angezeigte* Mission und die dauerhaft *abgeschlossenen* aus.
    const newMissionData = getRandomAvailableMission(existingMissionTexts);

    if (!newMissionData) {
        showMessageBox("Alle verfügbaren Missionen wurden bereits abgeschlossen! Bitte starte ein neues Spiel mit Reset.");
        // Setze das Feld auf den "Keine Missionen" Placeholder
        setMissions(prevMissions => prevMissions.map(m => 
            m.id === missionId ? { id: missionId, text: 'Keine Missionen verfügbar', score: 0, type: 'fixed', collectionValue: 0, minCollectionValue: 0, maxCollectionValue: 6, step: 1 } : m
        ));
        return;
    }

    // 3. Füge die neue Mission in den Zustand ein
    setMissions(prevMissions => prevMissions.map(m => 
        m.id === missionId ? { ...newMissionData, id: missionId } : m
    ));

    showMessageBox(`Neue Mission für Feld ${missionId.slice(-1)} gezogen: "${newMissionData.text}"`);
  }, [missions, getRandomAvailableMission, showMessageBox]);

  // Handler, wenn eine Mission mit ✓ abgeschlossen wird
  const handleCompleteMission = (missionId, missionText, missionScore, missionType, collectionValue) => {
    if (missionText === 'Wähle Missionen aus' || missionText === 'Keine Missionen verfügbar' || allAvailableMissions.length === 0) {
        showMessageBox("Diese Mission kann nicht abgeschlossen werden.");
        return;
    }

    let awardedScore = missionScore;
    if (missionType === 'collection') {
        const mission = missions.find(m => m.id === missionId);
        const minVal = mission?.minCollectionValue !== undefined ? mission.minCollectionValue : 0;
        const maxVal = mission?.maxCollectionValue !== undefined ? mission.maxCollectionValue : 6;
        const stepVal = mission?.step !== undefined ? mission.step : 1;
        
        const isValidStep = (collectionValue - minVal) % stepVal === 0;

        if (collectionValue < minVal || collectionValue > maxVal || !isValidStep) {
             showMessageBox(`Sammelmission muss mit einem Wert zwischen ${minVal} und ${maxVal} in Schritten von ${stepVal} abgeschlossen werden. Aktueller Wert: ${collectionValue}.`);
             return;
        }
        awardedScore = collectionValue;
    }

    setMissionenScore(prevScore => prevScore + awardedScore);

    // Wichtig: Missionstext zu den abgeschlossenen HINZUFÜGEN (dauerhafter Ausschluss bis zum Game Reset)
    setCompletedMissionTexts(prev => [...new Set([...prev, missionText])]);

    // Mission durch Placeholder ersetzen
    setMissions(prevMissions => {
        return prevMissions.map(m => {
            if (m.id === missionId) {
                const defaultPlaceholder = defaultMissions.find(def => def.id === missionId) || defaultMissions[0];
                return { ...defaultPlaceholder, id: missionId }; 
            }
            return m;
        });
    });

    showMessageBox(`Mission "${missionText}" abgeschlossen! +${awardedScore} Punkt(e).`);
  };

  // Handler, wenn eine Mission mit X zurückgesetzt wird (Slot wird geleert)
  const handleResetMission = (missionId, missionText) => {
    if (missionText === 'Wähle Missionen aus' || missionText === 'Keine Missionen verfügbar') {
        showMessageBox("Dieser Slot ist bereits leer.");
        return;
    }

    // Wichtig: Missionstext aus abgeschlossenen ENTFERNEN (damit sie wieder gezogen werden kann)
    setCompletedMissionTexts(prev => prev.filter(txt => txt !== missionText)); 

    // Mission durch Placeholder ersetzen (damit man mit "Neu Ziehen" eine neue ziehen kann)
    setMissions(prevMissions => {
        return prevMissions.map(m => {
            if (m.id === missionId) {
                const defaultPlaceholder = defaultMissions.find(def => def.id === missionId) || defaultMissions[0];
                return { ...defaultPlaceholder, id: missionId }; 
            }
            return m;
        });
    });
    
    showMessageBox(`Mission "${missionText}" zurückgesetzt. Du kannst mit "Neu Ziehen" eine neue ziehen.`);
  };

  // Funktion zum Speichern der aktuellen Runde
  const saveCurrentRound = () => {
    if (!documentKey) {
      showMessageBox("Bitte gib eine Spieler-ID (Namen) ein, bevor du eine Runde speicherst!");
      return;
    }
    const now = new Date();
    const newEntry = {
      date: now.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }),
      playerID: playerID, // Speichert den Anzeigenamen
      playerCounters: counters.map(c => ({ id: c.id, title: c.title, count: c.count })),
      scores: {
        verteilt: verteiltScore,
        serie: serieScore,
        sonder: sonderScore,
        missionen: missionenScore,
        gadgets: displayedGadgetCounter, 
        total: totalScoreSum,
      },
      currentSerieValue: serieValue,
      savedMissions: missions.map(m => ({ id: m.id, text: m.text, score: m.score, type: m.type, collectionValue: m.collectionValue })),
      completedMissionsAtSave: [...completedMissionTexts],
      currentGadgetStates: gadgetStates, 
      manualGadgetCounterAdjustment: manualGadgetCounterAdjustment, 
    };
    setGameHistory(prevHistory => [...prevHistory, newEntry]);
    showMessageBox("Aktuelle Runde erfolgreich gespeichert!");
  };

  // Buttons sollen deaktiviert sein, wenn kein Name eingegeben wurde
  const isActionDisabled = !documentKey;


  return (
    <div className="min-h-screen bg-stone-900 flex items-center justify-center p-4 font-serif">
      <div className="bg-amber-50 rounded-xl shadow-2xl p-4 md:p-8 pb-16 max-w-4xl w-full border-4 border-stone-800">
        <h1 className="text-4xl font-extrabold text-center text-stone-900 mb-6 drop-shadow-md">
          Kneipenschach Tracker
        </h1>

        {/* Spieler-ID Eingabe */}
        <div className="mb-8 p-4 bg-amber-100 rounded-lg shadow-inner border border-stone-300">
          <label htmlFor="player-id" className="block text-xl font-semibold text-stone-700 mb-2 text-center">
            Deine Spieler-ID (Name):
          </label>
          <input
            type="text"
            id="player-id"
            value={playerID}
            onChange={(e) => setPlayerID(e.target.value)}
            placeholder="Namen hier eingeben"
            className="w-full p-2 text-center text-lg font-bold bg-transparent border-b-2 border-stone-400 focus:outline-none focus:border-stone-700"
            aria-label="Spieler ID"
          />
          {!documentKey && (
             <p className="text-red-500 text-center mt-2 text-sm font-semibold">Bitte gib deinen Namen ein, um deinen Spielstand zu laden/speichern.</p>
          )}
        </div>

        {/* Serie-Schieberegler */}
        <div className="mb-10 p-4 bg-amber-100 rounded-lg shadow-inner border border-stone-300">
          <label htmlFor="serie-slider" className="block text-2xl font-semibold text-stone-700 mb-4 text-center">
            Serie: <span className="text-indigo-800">{serieValue}</span>
          </label>
          <input
            type="range"
            id="serie-slider"
            min="1"
            max="4"
            value={serieValue}
            onChange={handleSerieChange}
            className="w-full h-3 bg-stone-300 rounded-lg appearance-none cursor-pointer range-lg focus:outline-none focus:ring-4 focus:ring-stone-500"
            style={{ accentColor: '#4a3f35' }}
          />
        </div>

        {/* Zähler-Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
          {counters.map(counter => (
            <Counter
              key={counter.id}
              initialTitle={counter.title}
              currentCount={counter.count}
              onCountChange={(newCount) => handleCounterChange(counter.id, newCount)}
              onTitleChange={(newTitle) => handleCounterTitleChange(counter.id, newTitle)}
              onRemove={() => removeCounter(counter.id)}
              onReset={() => handleCounterChange(counter.id, 0)}
            />
          ))}
        </div>
        {/* Button zum Hinzufügen weiterer Zähler */}
        <div className="flex justify-center mt-8">
          <button
            onClick={addCounter}
            className="bg-stone-700 hover:bg-stone-800 text-amber-100 font-bold py-3 px-6 rounded-full shadow-lg transition duration-300 transform hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-stone-500 text-2xl"
            aria-label="Neuen Zähler hinzufügen"
          >
            +
          </button>
        </div>

        {/* Trennlinie */}
        <hr className="my-12 border-t-2 border-stone-400" />

        {/* Schnellauswahl Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
          <button
            onClick={() => setVerteiltScore(v => v + 1)}
            disabled={isActionDisabled}
            className={`w-full font-bold py-4 px-6 rounded-lg shadow-lg transition duration-300 transform ${isActionDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-red-700 hover:bg-red-800 text-white hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-red-400'} text-xl`}
            aria-label="Bester Verteiler, +1 Punkt"
          >
            Bester Verteiler (+1)
          </button>
          <button
            onClick={() => setSerieScore(s => s + 1)}
            disabled={isActionDisabled}
            className={`w-full font-bold py-4 px-6 rounded-lg shadow-lg transition duration-300 transform ${isActionDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-700 hover:bg-blue-800 text-white hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-blue-400'} text-xl`}
            aria-label="Beste Serie, +1 Punkt"
          >
            Beste Serie (+1)
          </button>
          <button
            onClick={() => setSonderScore(s => s + 1)}
            disabled={isActionDisabled}
            className={`w-full font-bold py-4 px-6 rounded-lg shadow-lg transition duration-300 transform ${isActionDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-700 hover:bg-green-800 text-white hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-green-400'} text-xl`}
            aria-label="Sonderpunkt, +1 Punkt"
          >
            Sonderpunkt (+1)
          </button>
        </div>

        {/* Missionen Section */}
        <div className="p-4 md:p-6 rounded-xl shadow-2xl bg-pink-100 border-4 border-pink-700">
          <h2 className="text-3xl font-extrabold text-center text-pink-800 mb-6 drop-shadow-md">Missionen</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {missions.map(mission => (
              <div key={mission.id}>
                <MissionField
                  mission={mission}
                  onCollectionValueChange={(newValue) => handleCollectionValueChange(mission.id, newValue)}
                  onComplete={() => handleCompleteMission(mission.id, mission.text, mission.score, mission.type, mission.collectionValue)}
                  onReset={() => handleResetMission(mission.id, mission.text)}
                />
                {/* Neuer, unabhängiger Button unter jedem Missionsfeld */}
                <div className="flex justify-center mt-4">
                    <button
                      onClick={() => handleNewMissionDraw(mission.id)}
                      disabled={isActionDisabled}
                      className={`font-bold py-3 px-8 rounded-full shadow-lg transition duration-300 transform ${isActionDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-pink-700 hover:bg-pink-800 text-white hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-pink-400'} text-lg`}
                      title="Zieht eine neue Mission in diesen Slot. Nicht abgeschlossene Missionen sind wieder verfügbar."
                    >
                      Neu Ziehen
                    </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Gadgets Section (Geändert: Titel und Hintergrundfarbe) */}
        <div className="mt-12 p-4 md:p-6 rounded-xl shadow-2xl bg-stone-500 border-4 border-stone-700">
          <h2 className="text-3xl font-extrabold text-center text-white mb-6 drop-shadow-md">Gadgets</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {gadgetButtonsData.map(gadget => (
              <GadgetButton
                key={gadget.id}
                title={gadget.title}
                isActive={!!gadgetStates[gadget.id]}
                onToggle={() => handleGadgetToggle(gadget.id)}
              />
            ))}
          </div>
        </div>


        {/* Score-Tabelle */}
        <div className="mt-12 p-4 md:p-6 rounded-xl shadow-2xl bg-lime-100 border-4 border-lime-700">
          <h2 className="text-3xl font-extrabold text-center text-lime-800 mb-6 drop-shadow-md">Punkte</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {scoreCellsData.map(cell => (
              <ScoreCell
                key={cell.id}
                title={cell.title}
                bgColor={cell.bgColor}
                textColor={cell.textColor}
                currentCount={cell.currentCount}
                onCountChange={cell.onCountChange}
              />
            ))}
          </div>
          
          <div className="mt-8 flex justify-center">
            <div className="p-6 bg-amber-100 rounded-lg shadow-inner border border-stone-300 text-center w-full md:w-1/2">
              <h3 className="text-2xl font-semibold text-stone-700 mb-2">Gesamt</h3>
              <p className="text-5xl font-extrabold text-stone-900">{totalScoreSum}</p>
            </div>
          </div>

          <p className="text-center text-stone-600 italic mt-6 px-4">
            Spielende: Du erhältst +1 Punkt, wenn du die meisten Punkte in einer Kategorie hast. Bei Gleichstand erhält niemand die Punkte.
          </p>
        </div>

        {/* Aktionen */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <button
            onClick={saveCurrentRound}
            disabled={isActionDisabled}
            className={`w-full font-bold py-4 px-6 rounded-lg shadow-lg transition duration-300 transform ${isActionDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-700 hover:bg-blue-800 text-white hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-blue-400'} text-xl`}
            aria-label="Aktuelle Runde speichern"
          >
            Runde Speichern
          </button>
          <button
            onClick={resetAllStates} // Ruft jetzt den Groß-Reset auf
            disabled={isActionDisabled}
            className={`w-full font-bold py-4 px-6 rounded-lg shadow-lg transition duration-300 transform ${isActionDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-red-700 hover:bg-red-800 text-white hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-red-400'} text-xl`}
            aria-label="Spiel zurücksetzen"
          >
            Reset Spiel (Alle Missionen verfügbar)
          </button>
        </div>

        {/* Game History */}
        {gameHistory.length > 0 && (
          <div className="mt-12 p-4 md:p-6 rounded-xl shadow-2xl bg-stone-200 border-4 border-stone-400">
            <h2 className="text-3xl font-extrabold text-center text-stone-800 mb-6 drop-shadow-md">Verlauf</h2>
            <ul className="space-y-4 max-h-96 overflow-y-auto pr-2">
              {gameHistory.slice().reverse().map((entry, index) => (
                <li key={index} className="p-4 bg-white rounded-lg shadow border border-stone-300">
                  <p className="font-bold text-lg text-stone-700">
                    {entry.date} - ID: {entry.playerID} - Total: {entry.scores.total}
                  </p>
                  <details className="mt-2 text-stone-600">
                    <summary className="cursor-pointer font-semibold text-sm text-blue-700 hover:underline">Details anzeigen</summary>
                    <div className="mt-2 pl-4 border-l-2 border-stone-300 text-sm md:text-base">
                      <p><strong>Punkte:</strong> V: {entry.scores.verteilt}, S: {entry.scores.serie}, So: {entry.scores.sonder}, M: {entry.scores.missionen}, G: {entry.scores.gadgets || 0}</p>
                      <p><strong>Serie:</strong> {entry.currentSerieValue}</p>
                      <div><strong>Spieler-Zähler:</strong>
                        <ul className="list-disc pl-5">
                          {entry.playerCounters.map(c => (
                            <li key={c.id}>{c.title}: {c.count}</li>
                          ))}
                        </ul>
                      </div>
                      <div><strong>Angezeigte Missionen:</strong>
                        <ul className="list-disc pl-5">
                          {entry.savedMissions.map(m => (
                            <li key={m.id}>{m.text} {m.type === 'collection' ? `(${m.collectionValue} Pkt.)` : `(${m.score} Pkt.)`}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* MessageBox */}
        {messageBox.visible && (
          <MessageBox text={messageBox.text} onHide={hideMessageBox} />
        )}
        
      </div>
    </div>
  );
}

export default App;

