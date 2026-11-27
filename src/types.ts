export interface ActionStep {
  id: string;
  title: string;
  hint: string;
  detailHint: string;
  photo?: string;
}

export interface Contact {
  name: string;
  relation: string;
  phone: string;
}

export interface ActionCard {
  version: 1;
  id: string;
  title: string;
  purpose: string;
  destination: string;
  dateText: string;
  estimatedMinutes: number | null;
  prepItems: string[];
  steps: ActionStep[];
  contact: Contact;
  closing: string;
  isDemo?: boolean;
  createdAt: number;
  updatedAt: number;
  lastRun?: {
    stepIndex: number;
    updatedAt: number;
    difficultStepIndexes?: number[];
  };
}

export type Feeling = 'smooth' | 'nervous' | 'simpler';

export interface CompletionRecord {
  id: string;
  cardId: string;
  cardTitle: string;
  finishedAt: number;
  feeling: Feeling | null;
  difficultStepIndexes?: number[];
}

export type ElderTextSize = 'standard' | 'large' | 'xlarge';

export interface SharedTemplate {
  kind: 'zcwl-template';
  version: 1;
  title: string;
  purpose: string;
  prepItems: string[];
  steps: Array<Pick<ActionStep, 'title' | 'hint' | 'detailHint'>>;
  closing: string;
  sharedAt: string;
}

export interface PortableCardSnapshot {
  title: string;
  purpose: string;
  prepItems: string[];
  steps: Array<Pick<ActionStep, 'title' | 'hint' | 'detailHint'>>;
  closing: string;
}

export interface CardFormValues {
  title: string;
  purpose: string;
  destination: string;
  dateText: string;
  estimatedMinutes: string;
  prepItems: string[];
  steps: ActionStep[];
  contactName: string;
  contactRelation: string;
  contactPhone: string;
  closing: string;
}