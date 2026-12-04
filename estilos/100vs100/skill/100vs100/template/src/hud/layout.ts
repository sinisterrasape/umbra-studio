import { createContext, useContext } from "react";

// true when rendering the vertical Short (1080x1920): HUD pieces move out of the way
// of the Shorts interface (top bar, right-side buttons, bottom caption area).
export const TallContext = createContext(false);
export const useTall = () => useContext(TallContext);
