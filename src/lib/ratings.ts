import type { components } from './api/schema.d.ts';

export type RatingKey = keyof components['schemas']['Review']['ratings'];

export const ratingGroups = {
	quiet: ['noiseOutside', 'noiseInside', 'temperature', 'comfort'],
	building: ['managingCompany', 'payments', 'utilitiesServices', 'facilities', 'parking'],
	people: ['neighbours', 'transport'],
} as const satisfies Record<string, readonly RatingKey[]>;

export const ratingKeys = Object.values(ratingGroups).flat();

export const GOOD_FROM = 4;
export const MID_FROM = 3;

export function ratingLevel(score: number): 'good' | 'mid' | 'low' {
	if (score >= GOOD_FROM) return 'good';
	return score >= MID_FROM ? 'mid' : 'low';
}
