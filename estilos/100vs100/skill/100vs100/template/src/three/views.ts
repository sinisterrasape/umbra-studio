import type { View } from "../story/types";
import type { CamPose } from "./camera";

// Map camera poses. Kept free of three.js imports so the timeline can use them too.
export const VIEWS: Record<View, CamPose> = {
  both: { pos: [0, 58, 30], target: [0, 0, 2], fov: 40 },
  A: { pos: [-19, 31, 19], target: [-19, 0, 1.5], fov: 40 },
  B: { pos: [19, 31, 19], target: [19, 0, 1.5], fov: 40 },
  "A-camp": { pos: [-21, 15, 4], target: [-22, 0, -7.5], fov: 40 },
  "B-beach": { pos: [19, 13, 24], target: [19, 0, 11], fov: 40 },
  "B-hill": { pos: [21, 18, 2], target: [19, 1, -10], fov: 40 },
  "A-meet": { pos: [-20.4, 8.5, 1.2], target: [-20.6, 1, -6.2], fov: 40 },
  "B-camp": { pos: [17.4, 8.5, 1.2], target: [17.4, 1, -6.2], fov: 40 },
  sky: { pos: [0, 100, 70], target: [0, 0, 0], fov: 40 },
};

// A jump between islands is done as a fast whip pan instead of a slow glide
export const isWhip = (a: View, b: View) => Math.abs(VIEWS[a].target[0] - VIEWS[b].target[0]) > 15;
