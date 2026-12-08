const { withAppBuildGradle } = require("expo/config-plugins");

// Signs release builds with the Play upload key when CI provides it through
// env vars, and falls back to the debug key otherwise so sideload APK builds
// keep working. CARKEEP_VERSION_CODE lets CI give every Play upload a new,
// higher versionCode, which Play requires.
const RELEASE_SIGNING = `
        release {
            if (System.getenv("CARKEEP_UPLOAD_STORE_FILE")) {
                storeFile file(System.getenv("CARKEEP_UPLOAD_STORE_FILE"))
                storePassword System.getenv("CARKEEP_UPLOAD_STORE_PASSWORD")
                keyAlias System.getenv("CARKEEP_UPLOAD_KEY_ALIAS")
                keyPassword System.getenv("CARKEEP_UPLOAD_KEY_PASSWORD")
            }
        }`;

function replaceOnce(src, find, replacement, label) {
  if (!src.includes(find)) {
    throw new Error(`withReleaseSigning: could not find ${label} in app/build.gradle`);
  }
  return src.replace(find, replacement);
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes("CARKEEP_UPLOAD_STORE_FILE")) return cfg;

    gradle = replaceOnce(
      gradle,
      "signingConfigs {\n",
      `signingConfigs {${RELEASE_SIGNING}\n`,
      "signingConfigs block",
    );
    gradle = replaceOnce(
      gradle,
      "// see https://reactnative.dev/docs/signed-apk-android.\n            signingConfig signingConfigs.debug",
      '// see https://reactnative.dev/docs/signed-apk-android.\n            signingConfig System.getenv("CARKEEP_UPLOAD_STORE_FILE") ? signingConfigs.release : signingConfigs.debug',
      "release signingConfig",
    );
    gradle = gradle.replace(
      /versionCode (\d+)/,
      (_m, code) => `versionCode((System.getenv("CARKEEP_VERSION_CODE") ?: "${code}").toInteger())`,
    );

    cfg.modResults.contents = gradle;
    return cfg;
  });
};
