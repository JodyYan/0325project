import React, { useState, useRef, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import annotationPlugin from 'chartjs-plugin-annotation';
import ABTestingDashboard from './components/ABTestingDashboard';
import './index.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  annotationPlugin
);

const colors = {
  "A/B Testing": 'rgba(255, 99, 132, 1)',
  "Optimistic Initial Values": 'rgba(54, 162, 235, 1)',
  "e-Greedy": 'rgba(255, 206, 86, 1)',
  "Softmax": 'rgba(75, 192, 192, 1)',
  "UCB": 'rgba(153, 102, 255, 1)',
  "Thompson Sampling": 'rgba(255, 159, 64, 1)',
  "Bandit A": 'rgba(75, 192, 192, 1)',
  "Bandit B": 'rgba(255, 206, 86, 1)',
  "Bandit C": 'rgba(255, 99, 132, 1)',
  "True Mean": 'rgba(54, 162, 235, 1)',
  "Estimated Mean": 'rgba(153, 102, 255, 1)'
};

function App() {
  const [simulating, setSimulating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);
  const [activeTab, setActiveTab] = useState('general');
  
  const workerRef = useRef(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('./mabWorker.js', import.meta.url));
    workerRef.current.onmessage = (e) => {
      if (e.data.type === 'progress') {
        setProgress(p => p + 1);
      } else if (e.data.type === 'done') {
        setResults(e.data.results);
        setSimulating(false);
      }
    };
    return () => workerRef.current.terminate();
  }, []);

  const handleRunSimulation = () => {
    setSimulating(true);
    setProgress(0);
    setResults(null);
    workerRef.current.postMessage({
      budget: 10000,
      runs: 100,
      true_means: [0.8, 0.7, 0.5]
    });
  };

  const step = 100;
  const filteredLabels = [];
  for(let i=step; i<=10000; i+=step) {
    filteredLabels.push(i);
  }

  const createChartData = (metric) => {
    if (!results) return null;
    return {
      labels: filteredLabels,
      datasets: Object.keys(results).map(algo => {
        const rawData = results[algo][metric];
        const binnedData = [];
        for (let i = 0; i < rawData.length; i += step) {
          let sum = 0;
          let count = 0;
          for (let j = i; j < i + step && j < rawData.length; j++) {
            sum += rawData[j];
            count++;
          }
          binnedData.push(sum / count);
        }
        return {
          label: algo,
          data: binnedData,
          borderColor: colors[algo],
          backgroundColor: colors[algo],
          tension: 0.2,
          pointRadius: 0,
          borderWidth: 2
        };
      })
    };
  };

  const rewardData = createChartData('avgRewards');
  const optActionData = createChartData('optActionRates');

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { color: '#ffffff' } }
    },
    scales: {
      x: { ticks: { color: '#aaaaaa' }, grid: { color: '#333333' } },
      y: { ticks: { color: '#aaaaaa' }, grid: { color: '#333333' } }
    }
  };

  return (
    <div className="container">
      <header>
        <h1>Multi-Armed Bandit Simulation</h1>
        <p>10,000 steps, 100 averaged runs. Bandits: A(0.8), B(0.7), C(0.5)</p>
        <button onClick={handleRunSimulation} disabled={simulating}>
          {simulating ? `Simulating... (${progress}/6)` : 'Run Simulation'}
        </button>
      </header>

      {results && (
        <>
          <div className="tabs">
            <button className={activeTab === 'general' ? 'active' : ''} onClick={() => setActiveTab('general')}>General Comparison</button>
            <button className={activeTab === 'abtest' ? 'active' : ''} onClick={() => setActiveTab('abtest')}>A/B Testing Analysis</button>
          </div>

          {activeTab === 'general' && (
            <div className="charts">
              <div className="chart-container">
                <h2>Average Reward</h2>
                <div className="chart-wrapper">
                  <Line data={rewardData} options={{...chartOptions, scales: {...chartOptions.scales, y: {...chartOptions.scales.y, min: 0.4, max: 0.9}}}} />
                </div>
              </div>
              <div className="chart-container">
                <h2>% Optimal Action</h2>
                <div className="chart-wrapper">
                  <Line data={optActionData} options={{...chartOptions, scales: {...chartOptions.scales, y: {...chartOptions.scales.y, min: 0, max: 100}}}} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'abtest' && (
            <ABTestingDashboard results={results} />
          )}
        </>
      )}
    </div>
  );
}

export default App;
