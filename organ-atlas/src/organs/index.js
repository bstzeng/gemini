import { buildHeartSpecimen } from './heart.js';
import { buildLungsSpecimen } from './lungs.js';
import { buildStomachSpecimen } from './stomach.js';
import { buildKidneySpecimen } from './kidney.js';
import { buildNeuronSpecimen } from './neuron.js';
import { buildMuscleSpecimen } from './muscle.js';
import { buildPancreasSpecimen } from './pancreas.js';
import { buildImmuneSpecimen } from './immune.js';

export const ORGAN_BUILDERS = {
  heart: buildHeartSpecimen,
  lungs: buildLungsSpecimen,
  stomach: buildStomachSpecimen,
  kidney: buildKidneySpecimen,
  neuron: buildNeuronSpecimen,
  muscle: buildMuscleSpecimen,
  pancreas: buildPancreasSpecimen,
  immune: buildImmuneSpecimen,
};
