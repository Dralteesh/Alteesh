/**
 * يقسّم JSON الحالة المحفوظة (`{state:{...},version}`) إلى قطع نصية متتالية، بحيث يساوي دمجها حرفيًا JSON.stringify(value) (JSON صالح).
 * كل مصفوفة طويلة في `state` (المرضى، المواعيد...) تُقسَّم إلى مجموعات من `group` عنصرًا، فتغيير مريض واحد يغيّر قطعة واحدة فقط.
 * منطق نقي بلا اعتماديات (يُختبر بـ scripts/tests/backups/test-shard-json.ts).
 */
export const SHARD_GROUP = 100;

const isPlain = (v: any) => !!v && typeof v === "object" && !Array.isArray(v) && typeof v.toJSON !== "function";

export function shardPieces(value: any, group = SHARD_GROUP): string[] {
  if (!isPlain(value) || !isPlain(value.state)) return [JSON.stringify(value)];
  const out: string[] = [];
  let buf = "{";
  let firstTop = true;
  for (const tk of Object.keys(value)) {
    const tv = value[tk];
    if (tk === "state") {
      buf += (firstTop ? "" : ",") + '"state":{';
      firstTop = false;
      let firstS = true;
      for (const sk of Object.keys(tv)) {
        const sv = tv[sk];
        if (Array.isArray(sv) && sv.length > group) {
          buf += (firstS ? "" : ",") + JSON.stringify(sk) + ":[";
          firstS = false;
          out.push(buf);
          for (let i = 0; i < sv.length; i += group) {
            const parts: string[] = [];
            for (let j = i; j < Math.min(i + group, sv.length); j++) parts.push(JSON.stringify(sv[j]) ?? "null");
            out.push((i ? "," : "") + parts.join(","));
          }
          buf = "]";
        } else {
          const js = JSON.stringify(sv);
          if (js === undefined) continue;
          buf += (firstS ? "" : ",") + JSON.stringify(sk) + ":" + js;
          firstS = false;
        }
      }
      buf += "}";
    } else {
      const js = JSON.stringify(tv);
      if (js === undefined) continue;
      buf += (firstTop ? "" : ",") + JSON.stringify(tk) + ":" + js;
      firstTop = false;
    }
  }
  buf += "}";
  out.push(buf);
  return out;
}
