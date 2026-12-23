/* eslint-disable no-undef */

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Evita que Metro trate .svg como asset binario
config.resolver.assetExts = config.resolver.assetExts.filter(
  (ext) => ext !== "svg",
);

// Trata .svg como source
config.resolver.sourceExts = [...config.resolver.sourceExts, "svg"];

// Transformer para SVG
config.transformer.babelTransformerPath =
  require.resolve("react-native-svg-transformer");

module.exports = config;
