import { COFFEE } from "./coffee.ts";
import { GARMENTS } from "./garments.ts";
import { MACHINERY } from "./machinery.ts";
import type { Sample } from "./paper.ts";

export const SAMPLES: Sample[] = [...COFFEE, ...GARMENTS, ...MACHINERY];
