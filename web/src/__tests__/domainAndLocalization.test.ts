import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../localization/translations';
import { runRuleBasedCivicAnalysis } from '../services/geminiAiService';
import {
  categoryFromRaw,
  ClusterStatus,
  clusterStatusFromRaw,
  ComplaintCategory,
  ComplaintStatus,
  PriorityLevel,
  priorityFromRaw,
  statusFromRaw,
} from '../types/complaint';

describe('domain enums and localization parity', () => {
  it('parses raw categories, statuses, priorities, and cluster statuses safely', () => {
    expect(categoryFromRaw('Roads & Potholes')).toBe(ComplaintCategory.ROADS);
    expect(categoryFromRaw('water leakage')).toBe(ComplaintCategory.WATER_DRAINAGE);
    expect(categoryFromRaw('unknown')).toBe(ComplaintCategory.OTHER);

    expect(statusFromRaw('IN_PROGRESS')).toBe(ComplaintStatus.IN_PROGRESS);
    expect(statusFromRaw('Resolved')).toBe(ComplaintStatus.RESOLVED);
    expect(statusFromRaw(undefined)).toBe(ComplaintStatus.SUBMITTED);

    expect(priorityFromRaw('CRITICAL')).toBe(PriorityLevel.CRITICAL);
    expect(priorityFromRaw('Low')).toBe(PriorityLevel.LOW);
    expect(priorityFromRaw('invalid')).toBe(PriorityLevel.MEDIUM);

    expect(clusterStatusFromRaw('CONFIRMED_DUPLICATE')).toBe(
      ClusterStatus.CONFIRMED_DUPLICATE,
    );
    expect(clusterStatusFromRaw('')).toBe(ClusterStatus.OPEN);
  });

  it('keeps EN, HI, and MR translation keysets in complete parity', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const hiKeys = Object.keys(TRANSLATIONS.hi).sort();
    const mrKeys = Object.keys(TRANSLATIONS.mr).sort();

    expect(hiKeys).toEqual(enKeys);
    expect(mrKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(TRANSLATIONS.en[key].trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.hi[key].trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.mr[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('evaluates offline rule-based civic safety heuristics accurately', () => {
    const analysis = runRuleBasedCivicAnalysis(
      'Sparking live wire near school gate',
      'Exposed live electrical wire sparking on broken streetlight pole near primary school.',
      ComplaintCategory.OTHER,
      'Market Square Main Road',
      'en',
    );

    expect(analysis.suggestedCategory).toBe('Electricity & Streetlights');
    expect(analysis.suggestedPriority).toBe('Critical');
    expect(analysis.possibleSafetyConcern).toBe(true);
    expect(analysis.isAiGenerated).toBe(false);
  });
});
