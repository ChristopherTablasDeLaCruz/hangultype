export function KeyboardWarning({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg px-4 py-2 mb-3 bg-amber-400/10 text-amber-200 text-sm">
      <p role="alert">
        English input detected. Switch to Korean 2-Set and delete the Latin
        letters.
      </p>
      <button
        onClick={onClose}
        className="p-2 text-xl"
        aria-label="Close warning"
      >
        ×
      </button>
    </div>
  );
}
