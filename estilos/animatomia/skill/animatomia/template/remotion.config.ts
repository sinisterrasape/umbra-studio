import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
// three.js necesita WebGL con GPU en el Chrome sin ventana (en Windows con RTX: ANGLE)
Config.setChromiumOpenGlRenderer("angle");
