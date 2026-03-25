import React from 'react';
import { Line, Bar } from 'react-chartjs-2';
import ChartDataLabels from 'chartjs-plugin-datalabels';

const colors = {
  "Bandit A": 'rgba(54, 162, 235, 1)',
  "Bandit B": 'rgba(255, 159, 64, 1)',
  "Bandit C": 'rgba(75, 192, 192, 1)'
};

const ABTestingDashboard = ({ results }) => {
  if (!results || !results["A/B Testing"]) return null;
  const ab = results["A/B Testing"];

  const maxPulls = Math.max(...ab.abChart1Data.map(d => d.length));
  const c1Step = Math.max(1, Math.floor(maxPulls / 200)); 
  const labelsC1 = Array.from({length: maxPulls}, (_, i) => i+1).filter((_, i) => i % c1Step === 0);
  
  const c1Datasets = ["Bandit A", "Bandit B", "Bandit C"].map((name, idx) => {
    const data = ab.abChart1Data[idx];
    return {
      label: name,
      data: data.filter((_, i) => i % c1Step === 0),
      borderColor: colors[name],
      backgroundColor: colors[name],
      tension: 0.1,
      pointRadius: 0,
      borderWidth: 1.5
    };
  });

  const chart1Data = { labels: labelsC1, datasets: c1Datasets };

  const step = 20; 
  const labelsC2 = [];
  const c2Binned = [];
  const c2BinnedPlus = [];
  const c2BinnedMinus = [];

  for(let i=step; i<=10000; i+=step) {
    labelsC2.push(i);
    let sum = 0, sqSum = 0, count = 0;
    for (let j = i - step; j < i && j < 10000; j++) {
      if (ab.abCumAvgReward[j] !== undefined) {
        sum += ab.abCumAvgReward[j];
        sqSum += ab.abCumAvgRewardSq[j];
        count++;
      }
    }
    let mean = sum / Math.max(1, count);
    let meanSq = sqSum / Math.max(1, count);
    let variance = Math.max(0, meanSq - mean * mean);
    let std = Math.sqrt(variance);

    c2Binned.push(mean);
    c2BinnedPlus.push(mean + std);
    c2BinnedMinus.push(mean - std);
  }

  const chart2Data = {
    labels: labelsC2,
    datasets: [
      {
        label: '+1 Std Dev',
        data: c2BinnedPlus,
        borderColor: 'transparent',
        backgroundColor: 'rgba(100, 149, 237, 0.2)',
        tension: 0.2,
        pointRadius: 0,
        fill: 1
      },
      {
        label: 'Avg Return (100 runs)',
        data: c2Binned,
        borderColor: 'rgba(100, 149, 237, 1)',
        backgroundColor: 'transparent',
        tension: 0.2,
        pointRadius: 0,
        borderWidth: 2,
        fill: false
      },
      {
        label: '-1 Std Dev',
        data: c2BinnedMinus,
        borderColor: 'transparent',
        backgroundColor: 'rgba(100, 149, 237, 0.2)',
        tension: 0.2,
        pointRadius: 0,
        fill: 1
      }
    ]
  };

  const chart2Options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { title: { display: true, text: 'Dollars Spent (Total Budget)', color: '#1a1a1a' }, ticks: { color: '#1a1a1a' } },
      y: { min: 0.5, max: 1.25, title: { display: true, text: 'Average Return per Dollar', color: '#1a1a1a' }, ticks: { color: '#1a1a1a' } }
    },
    plugins: {
      legend: { labels: { color: '#1a1a1a', font: { size: 10 } } },
      datalabels: { display: false },
      annotation: {
        annotations: {
          exploreBox: {
            type: 'box',
            xMin: 0,
            xMax: 2000,
            backgroundColor: 'rgba(255, 235, 59, 0.1)',
            drawTime: 'beforeDraw'
          },
          exploitBox: {
            type: 'box',
            xMin: 2000,
            xMax: 10000,
            backgroundColor: 'rgba(76, 175, 80, 0.05)',
            drawTime: 'beforeDraw'
          },
          exploreLine: {
            type: 'line',
            xMin: 2000,
            xMax: 2000,
            borderColor: 'orange',
            borderWidth: 2,
            borderDash: [5, 5]
          },
          trueMeanLine: {
            type: 'line',
            yMin: 0.8,
            yMax: 0.8,
            borderColor: 'rgba(255, 0, 0, 0.5)',
            borderWidth: 1,
            borderDash: [2, 2],
            label: {
              display: true,
              content: 'Best Bandit True Mean (0.8)',
              position: 'end',
              backgroundColor: 'white',
              color: 'red',
              font: { size: 10 }
            }
          }
        }
      }
    }
  };

  const chart3Data = {
    labels: ['Bandit A', 'Bandit B', 'Bandit C'],
    datasets: [
      {
        label: 'True Mean',
        data: [0.8, 0.7, 0.5],
        backgroundColor: 'rgba(100, 149, 237, 0.8)'
      },
      {
        label: 'Estimated Mean (after $2,000 explore)',
        data: ab.abEstimatedMeans,
        backgroundColor: 'rgba(255, 182, 30, 0.8)'
      }
    ]
  };

  const chart3Options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: { min: 0, max: 1.1, title: { display: true, text: 'Mean Return', color: '#1a1a1a' }, ticks: { color: '#1a1a1a' } },
      x: { ticks: { color: '#1a1a1a' } }
    },
    plugins: {
      legend: { labels: { color: '#1a1a1a' } },
      datalabels: {
        display: true,
        align: 'end',
        anchor: 'end',
        color: '#1a1a1a',
        font: { size: 10 },
        formatter: (val) => val.toFixed(2)
      }
    }
  };

  const chart1Options = {
    responsive: true, maintainAspectRatio: false, 
    scales: { 
      y: { min: 0.45, max: 0.85, title: { display: true, text: 'Average Return', color: '#1a1a1a' }, ticks: { color: '#1a1a1a' } }, 
      x: { title: { display: true, text: 'Dollars Spent per Bandit', color: '#1a1a1a' }, ticks: { color: '#1a1a1a' } } 
    },
    plugins: {
      legend: { labels: { color: '#1a1a1a' } },
      datalabels: { display: false }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', padding: '1rem', background: '#F9F9F9', fontFamily: 'sans-serif' }}>
      
      <div style={{ textAlign: 'center', marginBottom: '-1rem' }}>
        <h2 style={{ color: 'black', margin: 0, fontSize: '1.1rem' }}>Explore-then-Exploit Bandit Simulation</h2>
        <h3 style={{ color: 'black', margin: 0, fontSize: '0.9rem' }}>Explore: $2,000 | Exploit: $8,000 | Total Budget: $10,000</h3>
      </div>

      <div style={{ backgroundColor: 'white', border: '1px solid #ccc', padding: '1rem', borderRadius: '4px' }}>
        <h3 style={{ textAlign: 'center', margin: 0, fontSize: '1rem', color: '#333' }}>A/B Test Simulation: Average Return vs Dollars Spent</h3>
        <div style={{ height: '400px', marginTop: '1rem' }}>
          <Line data={chart1Data} options={chart1Options} plugins={[ChartDataLabels]} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '1.5rem' }}>
        <div style={{ backgroundColor: 'white', border: '1px solid #ccc', padding: '1rem', borderRadius: '4px' }}>
          <h4 style={{ textAlign: 'center', margin: 0, fontSize: '0.9rem', color: '#333' }}>Cumulative Average Return vs. Dollars Spent</h4>
          <div style={{ height: '300px', marginTop: '1rem' }}>
            <Line data={chart2Data} options={chart2Options} plugins={[ChartDataLabels]} />
          </div>
        </div>

        <div style={{ backgroundColor: 'white', border: '1px solid #ccc', padding: '1rem', borderRadius: '4px' }}>
          <h4 style={{ textAlign: 'center', margin: 0, fontSize: '0.9rem', color: '#333' }}>True vs. Estimated Bandit Means<br/>(After Exploration Phase)</h4>
          <div style={{ height: '300px', margin: '2rem 1rem 0' }}>
            <Bar data={chart3Data} options={chart3Options} plugins={[ChartDataLabels]} />
          </div>
        </div>
      </div>

    </div>
  );
};

export default ABTestingDashboard;
