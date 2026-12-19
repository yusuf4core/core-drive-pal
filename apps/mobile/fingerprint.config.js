// EAS writes file variables (GOOGLE_SERVICES_JSON) to eas-environment-secrets outside the project. This machine
// cannot read secret ones, so leave them out of the runtime fingerprint, or the build stops at Configure expo-updates.
/** @type {import('expo/fingerprint').Config} */
module.exports = { ignorePaths: ["../../../eas-environment-secrets/**", "**/eas-environment-secrets/**"] };
