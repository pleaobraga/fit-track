const { applyReleaseSigning } = require('./withReleaseSigning');

// The relevant part of android/app/build.gradle as `expo prebuild` generates it.
const sampleBuildGradle = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe('applyReleaseSigning', () => {
  it('adds a release signing config that reads from Gradle properties', () => {
    const out = applyReleaseSigning(sampleBuildGradle);

    expect(out).toContain('storeFile file(FITTRACK_UPLOAD_STORE_FILE)');
    expect(out).toContain('storePassword FITTRACK_UPLOAD_STORE_PASSWORD');
    expect(out).toContain('keyAlias FITTRACK_UPLOAD_KEY_ALIAS');
    expect(out).toContain('keyPassword FITTRACK_UPLOAD_KEY_PASSWORD');
    expect(out).toMatch(
      /buildTypes\s*{[\s\S]*release\s*{[\s\S]*signingConfig signingConfigs\.release/,
    );
  });

  it('is idempotent', () => {
    const once = applyReleaseSigning(sampleBuildGradle);

    expect(applyReleaseSigning(once)).toBe(once);
  });

  it('falls back to the debug signature when the properties are missing', () => {
    const out = applyReleaseSigning(sampleBuildGradle);
    const releaseBuildType = out.slice(out.indexOf('release {', out.indexOf('buildTypes {')));

    expect(releaseBuildType).toMatch(
      /if \(project\.hasProperty\('FITTRACK_UPLOAD_STORE_FILE'\)\) {\s*signingConfig signingConfigs\.release\s*} else {\s*signingConfig signingConfigs\.debug\s*}/,
    );
    // The key is only read inside the same guard, so a build without it still configures.
    const releaseSigningConfig = out.slice(out.indexOf('release {'), out.indexOf('buildTypes {'));
    expect(releaseSigningConfig).toMatch(
      /if \(project\.hasProperty\('FITTRACK_UPLOAD_STORE_FILE'\)\) {\s*storeFile/,
    );
  });

  it('leaves the debug build type on the debug signature', () => {
    const out = applyReleaseSigning(sampleBuildGradle);
    const debugBuildType = out.slice(
      out.indexOf('debug {', out.indexOf('buildTypes {')),
      out.indexOf('release {', out.indexOf('buildTypes {')),
    );

    expect(debugBuildType).toContain('signingConfig signingConfigs.debug');
    expect(debugBuildType).not.toContain('signingConfigs.release');
  });

  it('fails loudly when the generated file has no signing section', () => {
    expect(() => applyReleaseSigning('android {\n}\n')).toThrow(
      'withReleaseSigning: could not find "signingConfigs {\n" in android/app/build.gradle',
    );
  });
});
