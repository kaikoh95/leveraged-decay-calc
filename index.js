#!/usr/bin/env node

// ── Arg parsing ──
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 ? args[i + 1] : undefined;
};

const PRESETS = {
  TQQQ:  { leverage: 3, expenseRatio: 0.86, label: 'TQQQ (3x QQQ)' },
  SOXL:  { leverage: 3, expenseRatio: 0.76, label: 'SOXL (3x SOXX)' },
  UPRO:  { leverage: 3, expenseRatio: 0.91, label: 'UPRO (3x S&P 500)' },
  SPXL:  { leverage: 3, expenseRatio: 1.01, label: 'SPXL (3x S&P 500)' },
  QLD:   { leverage: 2, expenseRatio: 0.95, label: 'QLD (2x QQQ)' },
  SSO:   { leverage: 2, expenseRatio: 0.91, label: 'SSO (2x S&P 500)' },
};

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
  leveraged-decay-calc — Leveraged ETF decay simulator

  Usage:
    leveraged-decay-calc --leverage 3 --volatility 25 --days 252
    leveraged-decay-calc --preset TQQQ --volatility 20

  Options:
    --leverage <N>        Leverage factor (e.g. 2, 3)
    --volatility <pct>    Annualized volatility as % (e.g. 25)
    --days <N>            Trading days to simulate (default: 252)
    --drift <pct>         Annualized drift/return as % (default: 10)
    --expense-ratio <pct> Annual expense ratio as % (default: 0)
    --preset <NAME>       Use preset (${Object.keys(PRESETS).join(', ')})
    --seed <N>            Random seed for reproducibility
    --sims <N>            Monte Carlo simulations (default: 10000)

  Output:
    Theoretical leveraged return, actual simulated return,
    decay cost %, and annualized drag.
`);
  process.exit(0);
}

// ── Config ──
const preset = flag('preset') ? PRESETS[flag('preset').toUpperCase()] : null;
if (flag('preset') && !preset) {
  console.error(`Unknown preset: ${flag('preset')}. Available: ${Object.keys(PRESETS).join(', ')}`);
  process.exit(1);
}

const leverage     = parseFloat(flag('leverage') ?? preset?.leverage ?? 3);
const volatility   = parseFloat(flag('volatility') ?? 25) / 100;
const days         = parseInt(flag('days') ?? 252, 10);
const drift        = parseFloat(flag('drift') ?? 10) / 100;
const expenseRatio = parseFloat(flag('expense-ratio') ?? preset?.expenseRatio ?? 0) / 100;
const sims         = parseInt(flag('sims') ?? 10000, 10);
const seed         = flag('seed') ? parseInt(flag('seed'), 10) : null;

// ── Seeded PRNG (xoshiro128**) ──
function makeRng(s) {
  let state = [s, s ^ 0xdeadbeef, s ^ 0xcafebabe, s ^ 0x12345678];
  const rotl = (x, k) => ((x << k) | (x >>> (32 - k))) >>> 0;
  return () => {
    const result = (Math.imul(rotl(Math.imul(state[1], 5), 7), 9) >>> 0) / 4294967296;
    const t = (state[1] << 9) >>> 0;
    state[2] ^= state[0]; state[3] ^= state[1]; state[1] ^= state[2]; state[0] ^= state[3];
    state[2] ^= t; state[3] = rotl(state[3], 11);
    return result;
  };
}

const rng = seed !== null ? makeRng(seed) : Math.random;

// Box-Muller
function randn() {
  let u, v;
  do { u = rng(); } while (u === 0);
  v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ── Simulation ──
const dt = 1 / 252;
const dailyDrift = drift * dt;
const dailyVol = volatility * Math.sqrt(dt);
const dailyER = expenseRatio / 252;

let sumUnlev = 0, sumLev = 0;
let sumUnlev2 = 0, sumLev2 = 0;

for (let sim = 0; sim < sims; sim++) {
  let unlev = 1, lev = 1;
  for (let d = 0; d < days; d++) {
    const z = randn();
    const dailyReturn = dailyDrift - 0.5 * volatility * volatility * dt + dailyVol * z;
    const underlyingReturn = Math.exp(dailyReturn) - 1;

    unlev *= (1 + underlyingReturn);
    lev *= (1 + leverage * underlyingReturn - dailyER);
  }
  sumUnlev += unlev; sumUnlev2 += unlev * unlev;
  sumLev += lev; sumLev2 += lev * lev;
}

const avgUnlev = sumUnlev / sims;
const avgLev = sumLev / sims;
const stdUnlev = Math.sqrt(sumUnlev2 / sims - avgUnlev * avgUnlev);
const stdLev = Math.sqrt(sumLev2 / sims - avgLev * avgLev);

const underlyingReturn = (avgUnlev - 1) * 100;
const theoreticalLev = underlyingReturn * leverage;
const actualLevReturn = (avgLev - 1) * 100;
const decayCost = theoreticalLev - actualLevReturn;
const years = days / 252;
const annualizedActual = (Math.pow(avgLev, 1 / years) - 1) * 100;
const annualizedTheoretical = (Math.pow(1 + theoreticalLev / 100, 1 / years) - 1) * 100;
const annualizedDrag = annualizedTheoretical - annualizedActual;

// ── Analytical decay estimate ──
// Variance drain ≈ -0.5 * (L² - L) * σ²  per year
const analyticDecayAnnual = 0.5 * (leverage * leverage - leverage) * volatility * volatility * 100;

// ── Output ──
const line = '─'.repeat(52);
const pct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
const fmt = (label, val) => `  ${label.padEnd(34)} ${val}`;

console.log();
console.log(`  ╔${'═'.repeat(50)}╗`);
console.log(`  ║  ${'LEVERAGED ETF DECAY CALCULATOR'.padEnd(48)}║`);
console.log(`  ╚${'═'.repeat(50)}╝`);
console.log();

if (preset) console.log(fmt('Preset:', preset.label));
console.log(fmt('Leverage:', `${leverage}x`));
console.log(fmt('Annualized Volatility:', `${(volatility * 100).toFixed(1)}%`));
console.log(fmt('Annualized Drift:', `${(drift * 100).toFixed(1)}%`));
console.log(fmt('Expense Ratio:', `${(expenseRatio * 100).toFixed(2)}%`));
console.log(fmt('Trading Days:', `${days} (${years.toFixed(1)} yr)`));
console.log(fmt('Simulations:', sims.toLocaleString()));
console.log();
console.log(`  ${line}`);
console.log(`  ${'RESULTS'.padStart(30)}`);
console.log(`  ${line}`);
console.log();
console.log(fmt('Underlying Return (avg):', pct(underlyingReturn)));
console.log(fmt('Theoretical Leveraged Return:', pct(theoreticalLev)));
console.log(fmt('Actual Leveraged Return:', pct(actualLevReturn)));
console.log();
console.log(fmt('Decay Cost:', pct(decayCost)));
console.log(fmt('Annualized Drag:', `${pct(annualizedDrag)} / yr`));
console.log(fmt('Analytic Decay (variance drain):', `${pct(analyticDecayAnnual)} / yr`));
console.log();
console.log(`  ${line}`);
console.log(fmt('Std Dev (underlying):', pct(stdUnlev * 100)));
console.log(fmt('Std Dev (leveraged):', pct(stdLev * 100)));
console.log(`  ${line}`);
console.log();
