// NOAA Global Monitoring Laboratory, global monthly mean CO2 mole fraction.
// https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_gl.txt
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(process.argv[2], 'utf8');
const rows = src.split(/\r?\n/).filter((line) => /^\s*\d{4}\s/.test(line));
const months = rows.map((row, i) => {
  const [year, month, , value, unc] = row.trim().split(/\s+/).map(Number);
  if (year !== 1979 + Math.floor(i / 12) || month !== (i % 12) + 1 || !(value > 0 && unc >= 0))
    throw new Error('Invalid or missing reading at ' + row);
  return [Math.round(100 * value), Math.round(100 * unc)];
});
if (months.length < 573) throw Error('Incomplete archive');
writeFileSync('data/atmosphere.json', JSON.stringify(months) + '\n');
console.log(months.length, 'NOAA global monthly means and uncertainties');
