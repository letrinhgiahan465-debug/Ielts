import type { ReadingTestDefinition } from "@/domain/reading/schema";
import { pencilPassage } from "./pencil";

/** Every authored reading test. Add new tests here, then run `pnpm reading:build`. */
export const allReadingTests: ReadingTestDefinition[] = [pencilPassage];
