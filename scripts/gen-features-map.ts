/** يولّد docs/launch/FEATURES-MAP.generated.md من السجل: npx --yes tsx scripts/gen-features-map.ts */
import { writeFileSync } from "node:fs";
import { FEATURES } from "../src/lib/guide/features";
import { featuresMap } from "./features-map";

writeFileSync("docs/launch/FEATURES-MAP.generated.md", featuresMap());
console.log(`${FEATURES.length} ميزة`);
