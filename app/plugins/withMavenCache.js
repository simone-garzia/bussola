const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Repository Maven aggiuntivi per le build EAS (config plugin, fase prebuild).
 *
 * Sui worker EAS è disponibile la variabile EAS_BUILD_MAVEN_CACHE_URL (proxy Maven interno).
 * La aggiungiamo come primo repository nei blocchi `repositories` di android/build.gradle,
 * seguita dal mirror Google di Maven Central, prima di google()/mavenCentral(): così le
 * dipendenze dei moduli Expo non passano (o non passano solo) da repo.maven.apache.org,
 * che in alcuni momenti risponde 429 Too Many Requests ai worker di build.
 * Fuori da EAS la variabile non esiste: il blocco non viene eseguito e nulla cambia.
 */
const MARKER = 'Bussola: repository Maven per build EAS';

function snippet(indent) {
  return (
    `${indent}// ${MARKER} (proxy interno EAS + mirror Google di Maven Central)\n` +
    `${indent}def easMavenCacheUrl = System.getenv("EAS_BUILD_MAVEN_CACHE_URL")\n` +
    `${indent}if (easMavenCacheUrl) {\n` +
    `${indent}  maven { url = uri(easMavenCacheUrl); allowInsecureProtocol = true }\n` +
    `${indent}}\n` +
    `${indent}maven { url = uri("https://maven-central.storage-download.googleapis.com/maven2/") }\n`
  );
}

module.exports = function withMavenCache(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const buildGradle = path.join(cfg.modRequest.platformProjectRoot, 'build.gradle');
      if (!fs.existsSync(buildGradle)) return cfg;
      let contents = fs.readFileSync(buildGradle, 'utf8');
      if (!contents.includes(MARKER)) {
        contents = contents.replace(
          /(repositories\s*\{\s*\n)([ \t]*)(google\(\))/g,
          (match, head, indent, google) => `${head}${snippet(indent)}${indent}${google}`,
        );
        fs.writeFileSync(buildGradle, contents, 'utf8');
      }
      return cfg;
    },
  ]);
};
