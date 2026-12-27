import { View } from "react-native";
import { WebView } from "react-native-webview";

/** يقرأ بكسلات الشعار عبر canvas داخل WebView مخفي */
export function LogoPixels({ uri, onPixels }: { uri: string; onPixels: (px: number[]) => void }) {
  const html = `<script>var i=new Image();i.onload=function(){var c=document.createElement('canvas');c.width=c.height=48;var x=c.getContext('2d');x.drawImage(i,0,0,48,48);window.ReactNativeWebView.postMessage(JSON.stringify(Array.from(x.getImageData(0,0,48,48).data)))};i.src=${JSON.stringify(uri)};</script>`;
  return (
    <View style={{ width: 1, height: 1, opacity: 0 }} pointerEvents="none">
      <WebView originWhitelist={["*"]} source={{ html }} onMessage={(e) => onPixels(JSON.parse(e.nativeEvent.data))} />
    </View>
  );
}
