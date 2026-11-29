const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);
const nativeWindConfig = withNativeWind(config);

const originalResolveRequest = nativeWindConfig.resolver?.resolveRequest;

if (originalResolveRequest) {
  nativeWindConfig.resolver.resolveRequest = (context, moduleName, platform) => {
    const origin = (context.originModulePath || "").replace(/\\/g, "/");
    // Never hijack react-native when requested by react-native-css itself, expo-router, or react-native internals
    if (
      moduleName === "react-native" &&
      (origin.includes("react-native-css") ||
        origin.includes("expo-router") ||
        origin.includes("react-native/"))
    ) {
      return (config.resolver?.resolveRequest ?? context.resolveRequest)(
        context,
        moduleName,
        platform
      );
    }
    return originalResolveRequest(context, moduleName, platform);
  };
}

module.exports = nativeWindConfig;
