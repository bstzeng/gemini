import { buildHeartSpecimen } from './heart.js';
import { buildLungsSpecimen } from './lungs.js';
import { buildStomachSpecimen } from './stomach.js';
import { buildKidneySpecimen } from './kidney.js';
import { buildNeuronSpecimen } from './neuron.js';
import { buildMuscleSpecimen } from './muscle.js';
import { buildPancreasSpecimen } from './pancreas.js';
import { buildImmuneSpecimen } from './immune.js';
import { buildMaleReproSpecimen } from './maleRepro.js';
import { buildFemaleReproSpecimen } from './femaleRepro.js';
import { buildMitosisSpecimen } from './mitosis.js';
import { buildMeiosisSpecimen } from './meiosis.js';

export const ORGAN_BUILDERS = {
  heart: buildHeartSpecimen,
  lungs: buildLungsSpecimen,
  stomach: buildStomachSpecimen,
  kidney: buildKidneySpecimen,
  neuron: buildNeuronSpecimen,
  muscle: buildMuscleSpecimen,
  pancreas: buildPancreasSpecimen,
  immune: buildImmuneSpecimen,
  male_repro: buildMaleReproSpecimen,
  female_repro: buildFemaleReproSpecimen,
  mitosis: buildMitosisSpecimen,
  meiosis: buildMeiosisSpecimen,
};
