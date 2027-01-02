import { axons, backbone } from './fibers.mjs';
import { orbitDistance } from './model.mjs';
import { sky } from './facts.mjs';
import { trend } from './trends.mjs';

// Build the static strands once. Transfer typed arrays instead of cloning Three objects.
const dna = [backbone(0), backbone(1)];
const neuron = axons();
const transfers = [...dna, neuron.geometry].flatMap((m) => Object.values(m).map((a) => a.buffer));
self.postMessage({ fibers: { dna, axons: neuron } }, transfers);
self.onmessage = ({ data: start }) => {
  const birth = sky(start);
  const lunarPoints = trend(8, { start }).points;
  self.postMessage({ start, birth, lunarPoints });
  const orbit = orbitDistance(start).export(Date.now());
  self.postMessage({ start, orbit }, [orbit.buffer]);
};
