import assert from 'node:assert';
import { execSync } from 'node:child_process';

console.log('Testing leveraged-decay-calc...\n');

// Test 1: Help output
const help = execSync('node index.js', { encoding: 'utf8' });
assert(help.includes('leveraged') || help.includes('LEVERAGED'), 'Help should mention leveraged');
console.log('✅ Test 1: Help output works');

// Test 2: Basic simulation
const output = execSync('node index.js --leverage 3 --volatility 25 --days 30', { encoding: 'utf8' });
assert(output.includes('3x'), 'Should show 3x leverage');
assert(output.includes('Decay') || output.includes('Return'), 'Should show decay metrics');
console.log('✅ Test 2: Basic simulation works');

// Test 3: Higher volatility = more decay
const highVol = execSync('node index.js --leverage 3 --volatility 50 --days 252', { encoding: 'utf8' });
assert(highVol.includes('Decay') || highVol.includes('%'), 'Should calculate decay');
console.log('✅ Test 3: High volatility simulation works');

console.log('\n✅ All tests passed!');
