// B02: الإعدادات ظاهرة من الرئيسية والحساب والبحث
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (f: string) => readFileSync(f, "utf8");
assert.match(read("src/components/ui/SettingsButton.tsx"), /push\("\/settings"/);
assert.match(read("src/app/(tabs)/index.tsx"), /right=\{<SettingsButton \/>\}/);
assert.equal(read("src/app/account.tsx").match(/right=\{<SettingsButton \/>\}/g)?.length, 2);
assert.match(read("src/app/search.tsx"), /href: "\/settings"/);
console.log("settings entry: ok");
