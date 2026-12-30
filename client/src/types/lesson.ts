export interface DBLesson {
  id: string;
  title: string;
  description: string;
  phase: string;
  unit: number;
  lesson_number: number;
  difficulty: number;
  order_index: number;
  content_json: {
    unitTitle?: string;
    targetText: string;
    instructions: string;
    focusKeys: string[];
    reviewKeys?: string[];
  };
}

export interface Lesson {
  activity?: "assessment" | "adaptive";
  id: string;
  title: string;
  description: string;
  phase: "foundation" | "syllables" | "words" | "sentences" | "advanced";
  unit: number;
  lessonNumber: number;
  unitTitle?: string;

  targetText: string;
  sourceTarget?: string;
  instructions: string;

  focusKeys: string[];
  reviewKeys?: string[];

  difficulty: 1 | 2 | 3 | 4 | 5;
}
