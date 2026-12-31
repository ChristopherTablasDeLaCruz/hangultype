import { createContext, useContext } from "react";
export const KoreanStory = createContext(false);
export function useKoreanStory() {
  return useContext(KoreanStory);
}
