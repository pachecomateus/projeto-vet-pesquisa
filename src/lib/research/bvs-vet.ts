import type { BvsVetSearchLink } from './types';
import { cleanQuery } from './normalize';

const BVS_VET_PORTAL = 'https://www.bvs-vet.org.br/' as const;

export function createBvsVetSearchLink(query: string): BvsVetSearchLink {
  return {
    provider: 'bvs-vet',
    url: BVS_VET_PORTAL,
    query: cleanQuery(query),
    instructions: 'Abra o portal e informe a consulta no campo de pesquisa.',
  };
}
