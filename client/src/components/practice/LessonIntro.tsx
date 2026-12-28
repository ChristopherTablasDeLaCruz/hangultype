import { Lesson } from "@/types/lesson";

interface LessonIntroProps {
  lesson: Lesson;
  currentLineIndex: number;
  totalLines: number;
  onStart: () => void;
  isVisible: boolean;
}

export function LessonIntro({
  lesson,
  currentLineIndex,
  totalLines,
  onStart,
  isVisible,
}: LessonIntroProps) {
  if (!isVisible) return null;

  const shouldShowFocusKeys = lesson.phase === "foundation";

  return (
    <div className="my-auto flex justify-center">
      <div className="relative bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl max-w-2xl w-full p-5 sm:p-8 overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="relative z-10">
          <div className="text-center mb-6">
            <div className="inline-block px-3 py-1 mb-4 rounded-full border border-cyan-500/20 bg-cyan-500/10 text-cyan-400 text-xs font-mono tracking-widest uppercase">
              {lesson.phase} PHASE
            </div>

            <h2 className="text-3xl font-bold text-slate-100 mb-2 tracking-tight">
              {lesson.title}
            </h2>

            <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-mono text-slate-400">
              <span>LVL {lesson.difficulty}</span>
              <span className="text-slate-700">•</span>
              <span>LESSON {lesson.lessonNumber}</span>
              <span className="text-slate-700">•</span>
              <span>
                LINE {currentLineIndex + 1}/{totalLines}
              </span>
            </div>
          </div>

          <div className="mb-8 bg-slate-950/50 p-6 rounded-xl border border-white/5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
              Mission Brief
            </h3>
            <p className="text-slate-300 leading-relaxed text-lg">
              {lesson.instructions}
            </p>
            <p className="mt-3 text-sm text-slate-400">
              Use Korean 2-Set. Accuracy counts typed strokes, including
              mistakes. Backspace won’t lower your score.
            </p>
          </div>

          {shouldShowFocusKeys && (
            <div className="mb-8">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 text-center">
                Target Keys
              </h3>
              <div className="flex flex-wrap justify-center gap-3">
                {lesson.focusKeys.map((key, index) => (
                  <span
                    key={index}
                    className="flex items-center justify-center w-10 h-10 bg-slate-800 border-b-2 border-slate-700 text-cyan-400 rounded-lg font-mono text-xl shadow-lg"
                  >
                    {key}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="text-center">
            <button
              autoFocus
              onClick={onStart}
              className="group relative px-4 sm:px-10 py-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-xl font-bold text-lg transition-all duration-200 shadow-[0_0_20px_rgba(6,182,212,0.3)] hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] hover:-translate-y-1"
            >
              <span className="font-mono mr-2 opacity-50">./</span>
              START_SESSION
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
