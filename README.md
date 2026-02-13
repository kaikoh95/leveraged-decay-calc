# leveraged-decay-calc

A Node.js CLI that calculates leveraged ETF decay (volatility drag) over time using Monte Carlo simulation with geometric Brownian motion.

**Zero dependencies. Pure math.**

## Install

```bash
npm link   # or: npx . --preset TQQQ --volatility 25
```

## Usage

```bash
# Custom parameters
leveraged-decay-calc --leverage 3 --volatility 25 --days 252 --expense-ratio 0.95

# Use a preset
leveraged-decay-calc --preset TQQQ --volatility 20

# Zero-drift stress test (pure decay)
leveraged-decay-calc --leverage 3 --volatility 40 --drift 0

# Reproducible results
leveraged-decay-calc --preset SOXL --volatility 35 --seed 42
```

## Options

| Flag | Description | Default |
|------|-------------|---------|
| `--leverage <N>` | Leverage factor (2, 3, etc.) | 3 |
| `--volatility <pct>` | Annualized volatility % | 25 |
| `--days <N>` | Trading days to simulate | 252 |
| `--drift <pct>` | Annualized expected return % | 10 |
| `--expense-ratio <pct>` | Annual expense ratio % | 0 |
| `--preset <NAME>` | Preset: TQQQ, SOXL, UPRO, SPXL, QLD, SSO | — |
| `--sims <N>` | Monte Carlo simulations | 10000 |
| `--seed <N>` | Random seed for reproducibility | — |

## Presets

| Preset | Leverage | Expense Ratio |
|--------|----------|---------------|
| TQQQ | 3x | 0.86% |
| SOXL | 3x | 0.76% |
| UPRO | 3x | 0.91% |
| SPXL | 3x | 1.01% |
| QLD | 2x | 0.95% |
| SSO | 2x | 0.91% |

## What It Calculates

- **Theoretical Leveraged Return**: Underlying return × leverage factor (naive expectation)
- **Actual Leveraged Return**: Monte Carlo average of daily-rebalanced leveraged portfolio
- **Decay Cost**: Difference between theoretical and actual (volatility drag + expense ratio)
- **Annualized Drag**: Decay cost annualized
- **Analytic Variance Drain**: Theoretical formula: `0.5 × (L² − L) × σ²` per year

## Example Output

```
  ╔══════════════════════════════════════════════════╗
  ║  LEVERAGED ETF DECAY CALCULATOR                  ║
  ╚══════════════════════════════════════════════════╝

  Preset:                            TQQQ (3x QQQ)
  Leverage:                          3x
  Annualized Volatility:             25.0%
  Annualized Drift:                  10.0%
  Expense Ratio:                     0.86%
  Trading Days:                      252 (1.0 yr)
  Simulations:                       10,000

  ────────────────────────────────────────────────────
                         RESULTS
  ────────────────────────────────────────────────────

  Underlying Return (avg):           +10.41%
  Theoretical Leveraged Return:      +31.24%
  Actual Leveraged Return:           +32.83%

  Decay Cost:                        -1.59%
  Annualized Drag:                   -1.59% / yr
  Analytic Decay (variance drain):   +18.75% / yr

  ────────────────────────────────────────────────────
  Std Dev (underlying):              +27.72%
  Std Dev (leveraged):               +111.59%
  ────────────────────────────────────────────────────
```

> **Note**: When drift is strongly positive, compounding can *help* leveraged returns, making the naive "decay cost" negative. The analytic variance drain shows the theoretical drag component in isolation. Set `--drift 0` to see pure volatility decay.

## How It Works

1. Simulates daily underlying returns via GBM: `dS/S = μdt + σdW`
2. Each day, the leveraged portfolio returns `L × r_underlying − daily_ER`
3. Runs N Monte Carlo paths and averages terminal wealth
4. Compares against the naive `L × total_underlying_return` expectation

## License

MIT
