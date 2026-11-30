// Expo config plugin: signs release builds with the key described by Gradle properties,
// and falls back to the debug signature when those properties are missing (CI, other machines).
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// fit-track release signing';

const RELEASE_SIGNING_CONFIG = `        release {
            ${MARKER}
            if (project.hasProperty('FITTRACK_UPLOAD_STORE_FILE')) {
                storeFile file(FITTRACK_UPLOAD_STORE_FILE)
                storePassword FITTRACK_UPLOAD_STORE_PASSWORD
                keyAlias FITTRACK_UPLOAD_KEY_ALIAS
                keyPassword FITTRACK_UPLOAD_KEY_PASSWORD
            }
        }
`;

const RELEASE_BUILD_TYPE_SIGNING = `if (project.hasProperty('FITTRACK_UPLOAD_STORE_FILE')) {
                signingConfig signingConfigs.release
            } else {
                signingConfig signingConfigs.debug
            }`;

const DEBUG_SIGNING_LINE = 'signingConfig signingConfigs.debug';

/** Index right after `anchor`, searched from `from`; throws when the generated file changed shape. */
function indexAfter(text, anchor, from) {
  const index = text.indexOf(anchor, from);
  if (index === -1) {
    throw new Error(`withReleaseSigning: could not find "${anchor}" in android/app/build.gradle`);
  }
  return index + anchor.length;
}

/**
 * Adds a `release` signing config that reads from Gradle properties and makes the release
 * build type use it. Applying it twice gives the same text.
 */
function applyReleaseSigning(buildGradle) {
  if (buildGradle.includes(MARKER)) return buildGradle;

  const signingConfigsStart = indexAfter(buildGradle, 'signingConfigs {\n', 0);
  const withConfig =
    buildGradle.slice(0, signingConfigsStart) +
    RELEASE_SIGNING_CONFIG +
    buildGradle.slice(signingConfigsStart);

  const buildTypesStart = indexAfter(withConfig, 'buildTypes {', 0);
  const releaseStart = indexAfter(withConfig, 'release {', buildTypesStart);
  const signingEnd = indexAfter(withConfig, DEBUG_SIGNING_LINE, releaseStart);
  const signingStart = signingEnd - DEBUG_SIGNING_LINE.length;

  return (
    withConfig.slice(0, signingStart) + RELEASE_BUILD_TYPE_SIGNING + withConfig.slice(signingEnd)
  );
}

function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    gradleConfig.modResults.contents = applyReleaseSigning(gradleConfig.modResults.contents);
    return gradleConfig;
  });
}

module.exports = withReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
