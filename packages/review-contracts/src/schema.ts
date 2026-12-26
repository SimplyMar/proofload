import { z } from 'zod';

export const CATEGORIES = [
  'capacity',
  'latency',
  'availability',
  'consistency',
  'cost',
  'complexity',
  'reasoning',
] as const;
export const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const;

const findingSchema = z.strictObject({
  title: z.string(),
  category: z.enum(CATEGORIES),
  severity: z.enum(SEVERITIES),
  explanation: z.string(),
  evidenceRefs: z.array(z.string()),
  affectedComponentIds: z.array(z.string()),
  suggestedImprovement: z.string().nullable(),
  tradeoff: z.string().nullable(),
  confidence: z.enum(['high', 'medium', 'low']),
});
export type ReviewFinding = z.infer<typeof findingSchema>;

const strengthSchema = z.strictObject({
  title: z.string(),
  explanation: z.string(),
  evidenceRefs: z.array(z.string()),
});
export type ReviewStrength = z.infer<typeof strengthSchema>;

const assessmentSchema = z.strictObject({
  rubricItemId: z.string(),
  status: z.enum(['addressed', 'partially_addressed', 'not_addressed', 'unclear']),
  explanation: z.string(),
  evidenceRefs: z.array(z.string()),
});
export type RubricAssessment = z.infer<typeof assessmentSchema>;

/** What the AI must return. It has no field for pass or fail, so it cannot set one. */
export const reviewResponseSchema = z.strictObject({
  summary: z.string(),
  strengths: z.array(strengthSchema),
  findings: z.array(findingSchema),
  rubricAssessments: z.array(assessmentSchema),
  nextExperiment: z.string().nullable(),
  nextQuestion: z.string().nullable(),
});
export type ReviewResponse = z.infer<typeof reviewResponseSchema>;

/** A checked review, ready to show and save. */
export const reviewReportSchema = reviewResponseSchema.extend({
  schemaVersion: z.literal(1),
  challengeId: z.string(),
  challengeVersion: z.string(),
  designHash: z.string(),
  engineVersion: z.string(),
  promptVersion: z.string(),
  provider: z.string(),
  model: z.string(),
  createdAt: z.string(),
  /** How many statements were removed because they did not match the evidence. */
  removedCount: z.number().int().min(0),
});
export type ReviewReport = z.infer<typeof reviewReportSchema>;
