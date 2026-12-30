import {nativePlan} from './machine.mjs';
import {unsupportedNative} from './desktop.mjs';
import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fail} from './language.mjs';
import {nativeManifest} from './native-manifest.mjs';
import {web} from './build.mjs';
import packageInfo from '../package.json' with {type: 'json'};
import {exists, outputFolder, projectRoot, tool} from './packaging.mjs';

async function firstFile(paths) {
  for (const path of paths.filter(Boolean)) if (await exists(path)) return path;
  return undefined;
}
export async function androidTools() {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const fallbackSdk = process.platform === 'win32' ? 'E:/AndroidSDK' : '';
  const fallbackJdk = process.platform === 'win32' ? 'E:/androidstudio/jbr' : '';
  const defaultSdk = process.platform === 'win32' && process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '';
  const studioJdk = process.platform === 'win32' && process.env.ProgramFiles
    ? join(process.env.ProgramFiles, 'Android', 'Android Studio', 'jbr') : '';
  const configuredSdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  const sdkRoots = configuredSdk ? [configuredSdk] : [defaultSdk, fallbackSdk].filter(Boolean);
  const jdkCandidates = [...new Set([process.env.JAVA_HOME, studioJdk, fallbackJdk].filter(Boolean))];
  const installed = await Promise.all(sdkRoots.map(async sdk => {
    const candidates = await readdir(join(sdk, 'build-tools')).catch(() => []);
    return candidates.sort((a, b) => b.localeCompare(a, undefined, {numeric: true}))
      .map(name => join(sdk, 'build-tools', name));
  }));
  const paths = [process.env.XNY_ANDROID_BUILD_TOOLS, ...installed.flat()];
  let tools;
  for (const dir of paths.filter(Boolean)) {
    if (await exists(join(dir, 'aapt2' + exe)) && await exists(join(dir, 'lib', 'd8.jar')) &&
        await exists(join(dir, 'lib', 'apksigner.jar')) && await exists(join(dir, 'zipalign' + exe))) {
      tools = dir;
      break;
    }
  }
  const recovered = join(projectRoot, '.toolchain', 'android-35');
  const recoveredDirs = await readdir(recovered, {withFileTypes: true}).catch(() => []);
  const androidJar = await firstFile([
    process.env.XNY_ANDROID_JAR,
    ...sdkRoots.map(sdk => join(sdk, 'platforms', 'android-35', 'android.jar')),
    join(recovered, 'android.jar'),
    ...recoveredDirs.filter(entry => entry.isDirectory()).map(entry => join(recovered, entry.name, 'android.jar'))
  ]);
  const jdkToolNames = ['java', 'javac', 'jar', 'keytool'];
  let binaries = {};
  for (const jdk of jdkCandidates) {
    const paths = jdkToolNames.map(name => join(jdk, 'bin', name + exe));
    if ((await Promise.all(paths.map(exists))).every(Boolean)) {
      binaries = Object.fromEntries(jdkToolNames.map((name, index) => [name, paths[index]]));
      break;
    }
  }
  return {androidJar, tools, exe, ...binaries};
}
const runtimes = new Map();

async function compactActivity(ir, dir) {
  const {values, rows} = nativePlan(ir);
  const template = await readFile(join(projectRoot,'native/android/CompactActivity.java'), 'utf8');
  const program = rows.map(([kind,label,slot=0,a=0,b=0,op=0]) => {
    const text = JSON.stringify(label).replaceAll('\\\\', '\\134');
    return 'row("' + kind + '",' + text + ',' + [slot,a,b,op].join(',') + ');';
  }).join('\n');
  const source = join(dir,'MainActivity.java');
  await writeFile(source, template.replace('/*values*/',values.join(',')).replace('/*program*/',() => program));
  return source;
}

function loadAndroidRuntime({tools, exe, javac, jar, java, androidJar}, dir, source, debug) {
  const identity = JSON.stringify([tools, exe, javac, jar, java, androidJar, debug]);
  if (source || !runtimes.has(identity)) {
    const shared = (async () => {
      const classes = join(dir, 'runtime-classes');
      const resources = join(dir, 'runtime-resources.zip');
      const bytecode = join(dir, 'runtime-bytecode.jar');
      await mkdir(classes);
      await Promise.all([
        tool(join(tools, 'aapt2' + exe), ['compile', '--dir', join(projectRoot, 'native/android/res'), '-o', resources]),
        tool(javac, ['-encoding','UTF-8',debug ? '-g' : '-g:none','--release', '8', '-classpath', androidJar, '-d', classes,
          ...(source ? [source] : [join(projectRoot, 'native/android/MainActivity.java'), join(projectRoot, 'native/android/FolderPicker.java'),
          join(projectRoot, 'native/android/RecordStore.java')])])
      ]);
      await tool(jar, ['cf', bytecode, '-C', classes, '.']);
      await tool(java, ['-cp', join(tools, 'lib', 'd8.jar'), 'com.android.tools.r8.D8',
        debug ? '--debug' : '--release', '--min-api', '24', '--lib', androidJar, '--output', dir, bytecode]);
      return Promise.all([readFile(resources), readFile(join(dir, 'classes.dex'))]);
    })().catch(error => { if (!source) runtimes.delete(identity); throw error; });
    if (source) return shared;
    runtimes.set(identity, shared);
  }
  return runtimes.get(identity);
}

export async function packageAndroid(ir, name, {versionCode = 1, versionName = packageInfo.version, quiet = false, debug = false, sourceDirectory} = {}) {
  if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000 ||
      !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(versionName)) {
    fail('011', 'Invalid Android version code or name.', null);
  }
  const kit = await androidTools();
  const {androidJar, tools, exe, java, javac, jar, keytool} = kit;
  if (!androidJar || !tools || !java || !javac || !jar || !keytool) {
    fail('011', 'Android requires API 35 android.jar, complete build tools and a JDK. See XNY_ANDROID_JAR and JAVA_HOME.', null);
  }
  const compact = !unsupportedNative(ir).length;
  if (debug && process.env.XNY_ANDROID_SIGNING_STORE) fail('011','Use a development signing key for debugging.',null);
  const manifest = nativeManifest(ir);
  const title = (manifest.audioDeck ? '' : 'XNY ') + (name.replace(/[^A-Za-z0-9 _-]/g, ' ').trim().slice(0, 40) || 'Application');
  const app = 'xny.app.a' + createHash('sha256').update(manifest.appId).digest('hex').slice(0, 24);
  const dir = await outputFolder(name, 'android');
  const assets = join(dir, 'assets');
  await mkdir(assets);
  const xml = join(dir, 'AndroidManifest.xml');
  await Promise.all([
    !compact && writeFile(join(assets, 'index.html'), await web(ir, {host: 'android', sourceDirectory})),
    !compact && writeFile(join(assets, 'manifest.json'), JSON.stringify(manifest)),
    writeFile(xml, '<?xml version="1.0" encoding="utf-8"?>\n' +
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="' + app +
      '" android:versionCode="' + versionCode + '" android:versionName="' + versionName + '">' +
      '<uses-sdk android:minSdkVersion="24" android:targetSdkVersion="35"/>' +
      '<application android:debuggable="' + debug + '" android:allowBackup="false" android:usesCleartextTraffic="false" android:icon="@drawable/' +
        (manifest.audioDeck ? 'xny_deck_icon' : 'xny_icon') + '" android:label="' + title + '"' +
        (manifest.audioDeck ? ' android:enableOnBackInvokedCallback="false"' : '') + '>' +
      '<activity android:name="xny.mobile.MainActivity" android:exported="true">' +
      '<intent-filter><action android:name="android.intent.action.MAIN"/>' +
      '<category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity></application></manifest>')
  ]);
  const unsigned = join(dir, 'unsigned.apk');
  const aligned = join(dir, 'aligned.apk');
  const resources = join(dir, 'resources.zip');
  const [compiledResources, dex] = await loadAndroidRuntime(kit, dir, compact ? await compactActivity(ir,dir) : null, debug);
  await Promise.all([writeFile(resources, compiledResources), writeFile(join(dir, 'classes.dex'), dex)]);
  await tool(join(tools, 'aapt2' + exe), ['link', '-o', unsigned, '-I', androidJar, '--manifest', xml, '-A', assets, resources]);
  await tool(jar, ['uf', unsigned, '-C', dir, 'classes.dex']);
  await tool(join(tools, 'zipalign' + exe), ['-f', '-p', '4', unsigned, aligned]);

  const configured = process.env.XNY_ANDROID_SIGNING_STORE;
  const key = resolve(configured || join(projectRoot, '.toolchain', 'xny-android-debug.p12'));
  const alias = configured ? process.env.XNY_ANDROID_SIGNING_ALIAS : 'androiddebugkey';
  const storePassFile = process.env.XNY_ANDROID_SIGNING_STORE_PASSFILE;
  const keyPassFile = process.env.XNY_ANDROID_SIGNING_KEY_PASSFILE;
  if (configured && (!alias || !storePassFile || !keyPassFile || !await exists(key))) {
    fail('011', 'Release signing requires an existing keystore, alias and password files.', null);
  }
  if (!configured && !await exists(key)) {
    await mkdir(join(projectRoot, '.toolchain'), {recursive: true});
    await tool(keytool, ['-genkeypair', '-keystore', key, '-storetype', 'PKCS12', '-storepass', 'android',
      '-alias', alias, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=XNY Android Debug']);
  }
  const apk = join(dir, configured ? 'application-release.apk' : 'application-debug.apk');
  const signer = ['-jar', join(tools, 'lib', 'apksigner.jar')];
  const signerOutput = quiet ? {stdio:['ignore','ignore','ignore']} : {};
  await tool(java, [...signer, 'sign', '--ks', key, '--ks-key-alias', alias,
    '--ks-pass', configured ? 'file:' + resolve(storePassFile) : 'pass:android',
    '--key-pass', configured ? 'file:' + resolve(keyPassFile) : 'pass:android', '--out', apk, aligned], signerOutput);
  await tool(java, [...signer, 'verify', '--verbose', apk], signerOutput);
  return apk;
}

