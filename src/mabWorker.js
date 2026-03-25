function randomBinomial(p) {
  return Math.random() < p ? 1 : 0;
}

// Marsaglia and Tsang’s Method for Gamma Distribution
function randomGamma(alpha) {
  if (alpha < 1) {
    return randomGamma(1 + alpha) * Math.pow(Math.random(), 1 / alpha);
  }
  const d = alpha - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  let x, v, u;
  while (true) {
    do {
      x = randomNormal();
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    u = Math.random();
    if (u < 1 - 0.0331 * (x * x) * (x * x)) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

// Box-Muller transform for Normal Distribution
function randomNormal() {
  let u = 0, v = 0;
  while(u === 0) u = Math.random();
  while(v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function randomBeta(alpha, beta) {
  const gamma1 = randomGamma(alpha);
  const gamma2 = randomGamma(beta);
  return gamma1 / (gamma1 + gamma2);
}

self.onmessage = function(e) {
  const { budget, runs, true_means } = e.data;
  const n_arms = true_means.length;
  const algorithms = [
    { name: "A/B Testing", params: {} },
    { name: "Optimistic Initial Values", params: { init_val: 2.0, alpha: 0.1 } },
    { name: "e-Greedy", params: { epsilon: 0.1 } },
    { name: "Softmax", params: { tau: 0.04 } },
    { name: "UCB", params: { c: 1.0 } },
    { name: "Thompson Sampling", params: {} }
  ];

  const results = {};

  algorithms.forEach(algo => {
    // We want to average across runs, so keep sum of rewards and optimal actions per step
    const avgRewards = new Float32Array(budget);
    const optActionRates = new Float32Array(budget);

    // Extra A/B Testing Data
    let abChart1Data = [[], [], []];
    let abCumRewardSum = new Float64Array(budget);
    let abCumRewardSqSum = new Float64Array(budget);
    let abEstimatedMeansSum = new Float64Array(n_arms);

    for (let r = 0; r < runs; r++) {
      let q_values = new Float64Array(n_arms);
      let counts = new Int32Array(n_arms);

      if (algo.name === "Optimistic Initial Values") {
        for(let i=0; i<n_arms; i++) q_values[i] = algo.params.init_val;
      }

      let alpha_ts = new Float64Array(n_arms).fill(1);
      let beta_ts = new Float64Array(n_arms).fill(1);
      let runCumReward = 0;

      for (let t = 0; t < budget; t++) {
        let action = 0;

        if (algo.name === "A/B Testing") {
          const explorePhase = 2000;
          if (t < explorePhase) {
            action = Math.floor(Math.random() * n_arms);
          } else {
            // argmax q
            let maxVal = -Infinity;
            for(let i=0; i<n_arms; i++) {
              if (q_values[i] > maxVal) { maxVal = q_values[i]; action = i; }
            }
          }
        } 
        else if (algo.name === "Optimistic Initial Values") {
          let maxVal = -Infinity;
          for(let i=0; i<n_arms; i++) {
            if (q_values[i] > maxVal) { maxVal = q_values[i]; action = i; }
          }
        }
        else if (algo.name === "e-Greedy") {
          if (Math.random() < algo.params.epsilon) {
            action = Math.floor(Math.random() * n_arms);
          } else {
            let maxVal = -Infinity;
            for(let i=0; i<n_arms; i++) {
              if (q_values[i] > maxVal) { maxVal = q_values[i]; action = i; }
            }
          }
        }
        else if (algo.name === "Softmax") {
          let max_q = -Infinity;
          for(let i=0; i<n_arms; i++) if(q_values[i] > max_q) max_q = q_values[i];
          
          let sumExp = 0;
          let exps = new Float64Array(n_arms);
          for(let i=0; i<n_arms; i++) {
            exps[i] = Math.exp((q_values[i] - max_q) / algo.params.tau);
            sumExp += exps[i];
          }
          let r_val = Math.random();
          let c_prob = 0;
          for(let i=0; i<n_arms; i++) {
            c_prob += exps[i] / sumExp;
            if (r_val <= c_prob) { action = i; break; }
          }
        }
        else if (algo.name === "UCB") {
          if (t < n_arms) {
            action = t;
          } else {
            let maxVal = -Infinity;
            for(let i=0; i<n_arms; i++) {
              let ucb = q_values[i] + algo.params.c * Math.sqrt(Math.log(t + 1) / counts[i]);
              if (ucb > maxVal) { maxVal = ucb; action = i; }
            }
          }
        }
        else if (algo.name === "Thompson Sampling") {
          let maxVal = -Infinity;
          for(let i=0; i<n_arms; i++) {
            let theta = randomBeta(alpha_ts[i], beta_ts[i]);
            if (theta > maxVal) { maxVal = theta; action = i; }
          }
        }

        const reward = randomBinomial(true_means[action]);
        runCumReward += reward;
        counts[action]++;
        
        if (algo.name !== "Optimistic Initial Values") {
          q_values[action] += (reward - q_values[action]) / counts[action];
        } else {
          q_values[action] += algo.params.alpha * (reward - q_values[action]);
        }

        if (algo.name === "Thompson Sampling") {
          alpha_ts[action] += reward;
          beta_ts[action] += 1 - reward;
        }

        if (algo.name === "A/B Testing") {
          let cumAvg = runCumReward / (t + 1);
          abCumRewardSum[t] += cumAvg;
          abCumRewardSqSum[t] += cumAvg * cumAvg;
          if (t === 1999) {
            for(let i=0; i<n_arms; i++) abEstimatedMeansSum[i] += q_values[i];
          }
          if (r === 0 && t < 2000) {
            abChart1Data[action].push(q_values[action]);
          }
        }

        avgRewards[t] += reward;
        if (action === 0) { optActionRates[t] += 1; }
      }
    }

    for (let t = 0; t < budget; t++) {
      avgRewards[t] /= runs;
      optActionRates[t] = (optActionRates[t] / runs) * 100;
      if (algo.name === "A/B Testing") {
        abCumRewardSum[t] /= runs;
        abCumRewardSqSum[t] /= runs;
      }
    }

    let extraData = {};
    if (algo.name === "A/B Testing") {
      let abEstimatedMeans = Array.from(abEstimatedMeansSum).map(v => v / runs);
      extraData = {
        abChart1Data,
        abCumAvgReward: Array.from(abCumRewardSum),
        abCumAvgRewardSq: Array.from(abCumRewardSqSum),
        abEstimatedMeans
      };
    }

    results[algo.name] = { avgRewards, optActionRates, ...extraData };
    
    // Send progress
    self.postMessage({ type: 'progress', algo: algo.name });
  });

  self.postMessage({ type: 'done', results });
};
