import type { Role } from '@/engine/types';

export interface Candidate {
  id: string;
  role: Role;
  name: string;
  skill: number;
  stamina: number;
  hardiness: number;
  wage: number;
}

/** Vymyslené postavy. Pre každú rolu lacnejší a drahší kandidát s iným dôrazom. */
export const candidates: Candidate[] = [
  {
    id: 'hald',
    role: 'leader',
    name: 'Einar Hald',
    skill: 85,
    stamina: 60,
    hardiness: 65,
    wage: 120,
  },
  {
    id: 'whitcombe',
    role: 'leader',
    name: 'Arthur Whitcombe',
    skill: 60,
    stamina: 75,
    hardiness: 60,
    wage: 70,
  },
  {
    id: 'lindqvist',
    role: 'navigator',
    name: 'Nils Lindqvist',
    skill: 90,
    stamina: 50,
    hardiness: 55,
    wage: 110,
  },
  {
    id: 'moreau',
    role: 'navigator',
    name: 'Émile Moreau',
    skill: 60,
    stamina: 70,
    hardiness: 70,
    wage: 65,
  },
  {
    id: 'kovac',
    role: 'doctor',
    name: 'Štefan Kováč',
    skill: 85,
    stamina: 55,
    hardiness: 50,
    wage: 110,
  },
  {
    id: 'aske',
    role: 'doctor',
    name: 'Jonas Aske',
    skill: 55,
    stamina: 70,
    hardiness: 75,
    wage: 60,
  },
  {
    id: 'brandt',
    role: 'mechanic',
    name: 'Karl Brandt',
    skill: 85,
    stamina: 65,
    hardiness: 50,
    wage: 105,
  },
  {
    id: 'oconnor',
    role: 'mechanic',
    name: 'Tom O’Connor',
    skill: 55,
    stamina: 85,
    hardiness: 65,
    wage: 65,
  },
  {
    id: 'sunde',
    role: 'scout',
    name: 'Olav Sunde',
    skill: 90,
    stamina: 70,
    hardiness: 80,
    wage: 125,
  },
  {
    id: 'vesely',
    role: 'scout',
    name: 'Václav Veselý',
    skill: 60,
    stamina: 80,
    hardiness: 60,
    wage: 70,
  },
];
