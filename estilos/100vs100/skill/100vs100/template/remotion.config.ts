import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
// WebGL (three.js) needs a GPU-backed renderer in headless Chrome
Config.setChromiumOpenGlRenderer("angle");
