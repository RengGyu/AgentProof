import {expect,it} from 'vitest';
import plist from '../ios/App/App/Info.plist?raw';
import project from '../ios/App/App.xcodeproj/project.pbxproj?raw';
const swift=import.meta.glob<string>('../ios/App/App/*.swift',{query:'?raw',import:'default',eager:true});

// iOS 27 stops an app built with its SDK at launch when it has no scene manifest.
it('declares one window scene whose delegate is compiled into the iOS app',()=>{
 const manifest=plist.match(/<key>UIApplicationSceneManifest<\/key>[\s\S]*?<key>UISceneDelegateClassName<\/key>\s*<string>\$\(PRODUCT_MODULE_NAME\)\.(\w+)<\/string>/);
 expect(manifest).not.toBeNull();
 expect(manifest![0]).toMatch(/<key>UIApplicationSupportsMultipleScenes<\/key>\s*<false\/>/);
 const sources=project.match(/isa = PBXSourcesBuildPhase;[\s\S]*?files = \(([\s\S]*?)\);/)![1];
 const compiled=[...sources.matchAll(/\/\* (\w+\.swift) in Sources \*\//g)].map(([,file])=>swift['../ios/App/App/'+file]??'');
 expect(compiled.some(code=>new RegExp('class '+manifest![1]+'\\b[^{]*UIWindowSceneDelegate').test(code))).toBe(true);
});
