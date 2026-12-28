import { useEffect } from "react";

export function LogoPixels({ uri, onPixels }: { uri: string; onPixels: (px: number[]) => void }) {
  useEffect(() => {
    const i = new window.Image();
    i.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 48;
      const x = c.getContext("2d");
      if (!x) return;
      x.drawImage(i, 0, 0, 48, 48);
      onPixels(Array.from(x.getImageData(0, 0, 48, 48).data));
    };
    i.src = uri;
  }, [uri]);
  return null;
}
