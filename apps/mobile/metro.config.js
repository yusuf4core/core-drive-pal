// Metro, with Sentry's serializer: it gives each bundle a debug ID so crash reports match the source maps EAS uploads.
// Everything else is Expo's default config.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
