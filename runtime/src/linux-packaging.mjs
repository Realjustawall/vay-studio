import {unsupportedNative} from './desktop.mjs';
import {buildMachine} from './machine.mjs';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {web} from './build.mjs';
import {fail} from './language.mjs';
import {nativeManifest} from './native-manifest.mjs';
import {outputFolder,projectRoot,tool} from './packaging.mjs';

export async function packageLinux(ir, name, {sourceDirectory,debug=false}={}) {
  if (!unsupportedNative(ir).length && (process.platform === 'linux' || process.env.VAY_ZIG || process.env.VAY_LINUX_ZIG)) {
    const directory = await outputFolder(name,'linux');
    return buildMachine(ir,directory,'linux',tool,debug);
  }
  if (process.platform !== 'linux') fail('011','Linux executable builds require a Linux host and a C compiler.',null);
  const html=await web(ir,{host:'linux',sourceDirectory});
  if (Buffer.byteLength(html)>32*1024*1024) fail('011','The Linux page exceeds the 32 MiB launcher budget.',null);
  const identity=createHash('sha256').update(nativeManifest(ir).appId).digest('hex');
  const port=18000+parseInt(identity.slice(0,8),16)%34000;
  const dir=await outputFolder(name,'linux');
  const launcher=join(dir,'run');
  await tool(process.env.CC || 'cc', ['-std=c11','-O2','-Wall','-Wextra','-Werror',
    '-DXNY_PORT='+port,'-DXNY_PROFILE="'+identity.slice(0,20)+'"',
    join(projectRoot,'native','linux','launcher.c'),'-o',launcher]);
  await Promise.all([
    writeFile(join(dir,'index.html'),html),
    writeFile(join(dir,'RUN.txt'),'Run ./run on Linux with Chromium installed. Keep the files together. The launcher serves only this file over loopback while its Chromium window is open. No Node installation is needed.\n')
  ]);
  return launcher;
}
