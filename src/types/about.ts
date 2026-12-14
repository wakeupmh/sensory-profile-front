export const ABOUT_SECTIONS = ['likes', 'calms', 'bothers', 'communication', 'helps', 'important'] as const;
export type AboutSection = (typeof ABOUT_SECTIONS)[number];

export interface AboutContent {
  intro: string;
  likes: string[];
  calms: string[];
  bothers: string[];
  communication: string[];
  helps: string[];
  important: string[];
}

export interface AboutPage {
  childId: string;
  /** Só o primeiro nome. */
  childName: string;
  content: AboutContent;
  updatedAt: string | null;
}

export interface AboutSuggestion {
  section: AboutSection;
  source: 'sensory_profile' | 'learning' | 'care_notes';
  key?: string;
  text?: string;
}

export interface AboutShare {
  id: string;
  childId: string;
  expiresAt: string | null;
  createdAt: string;
}

export const EMPTY_ABOUT: AboutContent = {
  intro: '',
  likes: [],
  calms: [],
  bothers: [],
  communication: [],
  helps: [],
  important: [],
};
